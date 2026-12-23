import { and, eq, gt, lt, sql } from "drizzle-orm";
import { MAX_AI_USES } from "@/lib/ai/limits";
import type { Db } from "@/lib/db/client";
import { generationCache, usage } from "@/lib/db/schema";
import type { FormDef } from "@/lib/forms/types";

// Guests get a small daily allowance to try it out, an account gets MAX_AI_USES
// in total. The daily limits are the cost backstop independent of Gemini's quota.
export const LIMITS = {
	ANON_PER_DAY: 3,
	USER_CALLS_PER_DAY: 20,
	DAILY_BUDGET: 500,
} as const;

/** Stands in for the day in counters that never start over. */
export const ALL_TIME = "all-time";

/** Part of the cache key. Raise it when the instructions or the form shape change. */
const CACHE_VERSION = "v2";

function today(): string {
	return new Date().toISOString().slice(0, 10);
}

/** Per-request client IP. cf-connecting-ip is set by Cloudflare in production. */
export function getClientIp(req: Request): string {
	return (
		req.headers.get("cf-connecting-ip") ||
		req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
		"anon"
	);
}

/** Normalize (lowercase → trim → collapse spaces) then SHA-256 (Web Crypto). */
export async function normalizeHash(prompt: string): Promise<string> {
	const normalized = prompt.toLowerCase().trim().replace(/\s+/g, " ");
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(`${CACHE_VERSION}:${normalized}`),
	);
	return Array.from(new Uint8Array(digest))
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
}

type Counter = { day: string; scope: string; key: string };

const budget = (): Counter => ({ day: today(), scope: "global", key: "all" });
const guestUses = (ip: string): Counter => ({
	day: today(),
	scope: "ip",
	key: ip,
});
const userCalls = (userId: string): Counter => ({
	day: today(),
	scope: "user",
	key: userId,
});
const userUses = (userId: string): Counter => ({
	day: ALL_TIME,
	scope: "user",
	key: userId,
});

/** Counts one use unless the limit is reached. One statement, so two requests at once cannot both take the last one. */
async function take(db: Db, counter: Counter, limit: number): Promise<boolean> {
	const taken = await db
		.insert(usage)
		.values({ ...counter, count: 1 })
		.onConflictDoUpdate({
			target: [usage.day, usage.scope, usage.key],
			set: { count: sql`${usage.count} + 1` },
			setWhere: lt(usage.count, limit),
		})
		.returning({ count: usage.count });
	return taken.length > 0;
}

const matches = (counter: Counter) =>
	and(
		eq(usage.day, counter.day),
		eq(usage.scope, counter.scope),
		eq(usage.key, counter.key),
	);

async function giveBack(db: Db, counter: Counter): Promise<void> {
	await db
		.update(usage)
		.set({ count: sql`${usage.count} - 1` })
		.where(and(matches(counter), gt(usage.count, 0)));
}

/** How many AI uses an account has left. Guests have a daily limit instead. */
export async function aiUsesLeft(db: Db, userId: string): Promise<number> {
	const [row] = await db
		.select({ count: usage.count })
		.from(usage)
		.where(matches(userUses(userId)))
		.limit(1);
	return Math.max(0, MAX_AI_USES - (row?.count ?? 0));
}

/** Each one has a text under `Builder.errors` in messages/. */
export type LimitProblem = "budget" | "guest_limit" | "user_limit" | "user_day";

/**
 * Pay for one Gemini call before making it. An account pays with one of its
 * uses and gets it back through `refund` when the call brings no form. The
 * daily counters are never refunded, so failing calls still run into them.
 */
export async function payForCall(
	db: Db,
	{ ip, userId }: { ip: string; userId?: string },
): Promise<{ refund: () => Promise<void> } | { error: LimitProblem }> {
	if (!(await take(db, budget(), LIMITS.DAILY_BUDGET))) {
		return { error: "budget" };
	}
	const refuse = async (error: LimitProblem) => {
		await giveBack(db, budget());
		return { error };
	};

	if (!userId) {
		if (!(await take(db, guestUses(ip), LIMITS.ANON_PER_DAY))) {
			return refuse("guest_limit");
		}
		return { refund: async () => {} };
	}

	if (!(await take(db, userUses(userId), MAX_AI_USES))) {
		return refuse("user_limit");
	}
	const refund = () => giveBack(db, userUses(userId));
	if (!(await take(db, userCalls(userId), LIMITS.USER_CALLS_PER_DAY))) {
		await refund();
		return refuse("user_day");
	}
	return { refund };
}

/** An idea someone already had is answered from the cache, for free. */
export async function findCached(
	db: Db,
	hash: string,
): Promise<{ form: FormDef; locale: string } | null> {
	const [cached] = await db
		.select()
		.from(generationCache)
		.where(eq(generationCache.promptHash, hash))
		.limit(1);
	return cached ? { form: cached.formDef, locale: cached.locale } : null;
}

/** Cache a successful result so an identical idea is free next time. */
export async function cacheResult(
	db: Db,
	hash: string,
	form: FormDef,
	locale: string,
): Promise<void> {
	await db
		.insert(generationCache)
		.values({ promptHash: hash, formDef: form, locale })
		.onConflictDoNothing();
}
