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

const matches = (counter: Counter) =>
	and(
		eq(usage.day, counter.day),
		eq(usage.scope, counter.scope),
		eq(usage.key, counter.key),
	);

/** Counts one use, unless the limit is reached. Then it returns no row. */
const take = (db: Db, counter: Counter, limit: number) =>
	db
		.insert(usage)
		.values({ ...counter, count: 1 })
		.onConflictDoUpdate({
			target: [usage.day, usage.scope, usage.key],
			set: { count: sql`${usage.count} + 1` },
			setWhere: lt(usage.count, limit),
		})
		.returning({ count: usage.count });

const giveBack = (db: Db, counter: Counter) =>
	db
		.update(usage)
		.set({ count: sql`${usage.count} - 1` })
		.where(and(matches(counter), gt(usage.count, 0)));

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
): Promise<
	| { usesLeft: number | null; refund: () => Promise<void> }
	| { error: LimitProblem }
> {
	const total = userId && userUses(userId);
	const checks: { counter: Counter; limit: number; error: LimitProblem }[] = [
		{ counter: budget(), limit: LIMITS.DAILY_BUDGET, error: "budget" },
		...(userId && total
			? [
					{ counter: total, limit: MAX_AI_USES, error: "user_limit" as const },
					{
						counter: userCalls(userId),
						limit: LIMITS.USER_CALLS_PER_DAY,
						error: "user_day" as const,
					},
				]
			: [
					{
						counter: guestUses(ip),
						limit: LIMITS.ANON_PER_DAY,
						error: "guest_limit" as const,
					},
				]),
	];

	// One transaction, so an error halfway charges nobody.
	const [first, ...others] = checks.map(({ counter, limit }) =>
		take(db, counter, limit),
	);
	const taken = await db.batch([first, ...others]);

	const refused = checks.find((_, i) => taken[i].length === 0);
	if (refused) {
		const [undo, ...more] = checks
			.filter((_, i) => taken[i].length > 0)
			.map(({ counter }) => giveBack(db, counter));
		if (undo) await db.batch([undo, ...more]);
		return { error: refused.error };
	}
	return {
		usesLeft: total ? MAX_AI_USES - taken[1][0].count : null,
		refund: async () => {
			if (total) await giveBack(db, total);
		},
	};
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
