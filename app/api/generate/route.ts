import { editForm, generateForm } from "@/lib/ai/generate";
import {
	aiUsesLeft,
	cacheResult,
	findCached,
	getClientIp,
	type LimitProblem,
	normalizeHash,
	payForCall,
} from "@/lib/ai/guards";
import { MAX_AI_FORM_LENGTH, MAX_PROMPT_LENGTH } from "@/lib/ai/limits";
import { getOptionalUser } from "@/lib/auth/server";
import { getEnv } from "@/lib/cf";
import { getDb } from "@/lib/db/client";
import { checkForm } from "@/lib/forms/check";
import { normalizeStoredLocale } from "@/lib/forms/locale";
import type { FormDef } from "@/lib/forms/types";

/** Each one has a text under `Builder.errors` in messages/. */
export type GenerateProblem =
	| LimitProblem
	| "empty_prompt"
	| "prompt_too_long"
	| "form_invalid"
	| "form_too_long"
	| "unavailable"
	| "no_form";

export type GenerateReply =
	| { form: FormDef; locale: string; cached?: boolean; usesLeft: number | null }
	| { error: GenerateProblem };

const reply = (body: GenerateReply, status = 200) =>
	Response.json(body, { status });

// The single AI endpoint (Browser → here → Gemini). `prompt` alone drafts a new
// form; `prompt` with `form` changes that form. Either way the guards run in
// front of exactly one Gemini call.
export async function POST(request: Request): Promise<Response> {
	const env = getEnv();
	const body = ((await request.json().catch(() => null)) ?? {}) as Record<
		string,
		unknown
	>;

	// Cheap intrinsic checks first — before any counter or call.
	const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
	if (!prompt) return reply({ error: "empty_prompt" }, 400);
	if (prompt.length > MAX_PROMPT_LENGTH) {
		return reply({ error: "prompt_too_long" }, 400);
	}

	let current: FormDef | undefined;
	if (body.form !== undefined) {
		if (JSON.stringify(body.form).length > MAX_AI_FORM_LENGTH) {
			return reply({ error: "form_too_long" }, 400);
		}
		const checked = checkForm(body.form);
		if ("error" in checked) return reply({ error: "form_invalid" }, 400);
		current = checked.form;
	}

	const db = getDb(env);
	const userId = (await getOptionalUser())?.id;
	const usesLeft = userId ? await aiUsesLeft(db, userId) : null;
	// Also for ideas from the cache. The AI makes no more forms for this account.
	if (usesLeft === 0) return reply({ error: "user_limit" }, 429);

	const hash = await normalizeHash(prompt);
	const cached = current ? null : await findCached(db, hash);
	if (cached) return reply({ ...cached, cached: true, usesLeft });

	const payment = await payForCall(db, { ip: getClientIp(request), userId });
	if ("error" in payment) return reply(payment, 429);

	const result = current
		? await editForm(env, prompt, current, normalizeStoredLocale(body.locale))
		: await generateForm(env, prompt);
	if (!result.ok) {
		await payment.refund();
		return reply({ error: result.error }, 502);
	}

	const { form, locale } = result;
	if (!current) {
		// The form is paid for. It must arrive even if the cache does not work.
		await cacheResult(db, hash, form, locale).catch((error) =>
			console.error("Could not cache a generated form:", error),
		);
	}
	return reply({ form, locale, usesLeft: payment.usesLeft });
}
