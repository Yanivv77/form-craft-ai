import {
	detectLocale,
	normalizeEdit,
	normalizeFormDef,
	type SentQuestion,
} from "@/lib/ai/normalize";
import {
	EDIT_SYSTEM_PROMPT,
	GEMINI_EDIT_SCHEMA,
	GEMINI_RESPONSE_SCHEMA,
	SYSTEM_PROMPT,
} from "@/lib/ai/prompt";
import { visibleItems } from "@/lib/forms/items";
import { formDefSchema } from "@/lib/forms/schema";
import type { FormDef } from "@/lib/forms/types";

export type GenerateResult =
	| { ok: true; form: FormDef; locale: string }
	| { ok: false; error: "unavailable" | "no_form" };

/** Pull the concatenated text out of a Gemini generateContent response. */
export function extractText(data: unknown): string {
	const candidates = (data as { candidates?: unknown[] })?.candidates;
	if (!Array.isArray(candidates) || candidates.length === 0) return "";
	const parts = (candidates[0] as { content?: { parts?: unknown[] } })?.content
		?.parts;
	if (!Array.isArray(parts)) return "";
	return parts
		.map((p) => (p as { text?: string })?.text ?? "")
		.join("")
		.trim();
}

/**
 * Parse JSON, with ONE cleanup pass: strip ```json fences / surrounding prose
 * and retry. Returns null if it still can't parse — never a second model call.
 */
export function parseJsonLoose(text: string): unknown {
	try {
		return JSON.parse(text);
	} catch {
		// Fall through to a single cleanup attempt.
	}
	let cleaned = text.trim();
	const fence = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
	if (fence) cleaned = fence[1].trim();
	const first = cleaned.indexOf("{");
	const last = cleaned.lastIndexOf("}");
	if (first !== -1 && last > first) cleaned = cleaned.slice(first, last + 1);
	try {
		return JSON.parse(cleaned);
	} catch {
		return null;
	}
}

interface ModelRequest {
	system: string;
	text: string;
	schema: typeof GEMINI_RESPONSE_SCHEMA;
}

/**
 * The single Gemini chokepoint: exactly one upstream call per request. Quotas,
 * cache, and the budget brake sit in front of it, in lib/ai/guards.ts. Returns
 * the parsed JSON, or null after logging what went wrong.
 */
async function askGemini(
	env: CloudflareEnv,
	{ system, text, schema }: ModelRequest,
): Promise<unknown> {
	const model = env.GEMINI_MODEL || "gemini-3.1-flash-lite";
	const base =
		env.GEMINI_BASE_URL || "https://generativelanguage.googleapis.com";

	try {
		const response = await fetch(
			`${base}/v1beta/models/${model}:generateContent`,
			{
				method: "POST",
				headers: {
					"content-type": "application/json",
					"x-goog-api-key": env.GEMINI_API_KEY,
				},
				body: JSON.stringify({
					systemInstruction: { parts: [{ text: system }] },
					contents: [{ role: "user", parts: [{ text }] }],
					generationConfig: {
						responseMimeType: "application/json",
						responseSchema: schema,
						temperature: 0.2,
						// Room for a form with the most questions, in any language.
						maxOutputTokens: 16384,
						// Flash-Lite does not think by default; keep it off. Sent best-effort
						// — generation must still succeed if the field is ignored.
						thinkingConfig: { thinkingBudget: 0 },
					},
				}),
			},
		);
		const body = await response.text();
		// Visitors get a generic message, so the log is the only place the cause shows.
		if (!response.ok) {
			console.error(
				`Gemini ${model} returned ${response.status}:`,
				body.slice(0, 500),
			);
			return null;
		}
		const parsed = parseJsonLoose(extractText(JSON.parse(body)));
		if (parsed === null) {
			console.error(`Gemini ${model} returned no JSON:`, body.slice(-500));
		}
		return parsed;
	} catch (error) {
		console.error(`Gemini ${model} failed:`, error);
		return null;
	}
}

function toResult(
	parsed: unknown,
	normalize: (parsed: unknown) => FormDef,
	fallbackLocale?: string,
): GenerateResult {
	if (parsed === null) return { ok: false, error: "unavailable" };
	const result = formDefSchema.safeParse(normalize(parsed));
	if (!result.success || result.data.fields.length === 0) {
		return { ok: false, error: "no_form" };
	}
	return {
		ok: true,
		form: result.data,
		locale: detectLocale(parsed, fallbackLocale),
	};
}

/** Turns an idea into a validated FormDef. */
export async function generateForm(
	env: CloudflareEnv,
	prompt: string,
): Promise<GenerateResult> {
	return toResult(
		await askGemini(env, {
			system: SYSTEM_PROMPT,
			text: prompt,
			schema: GEMINI_RESPONSE_SCHEMA,
		}),
		normalizeFormDef,
	);
}

/** What the model sees of a form: no ids, and the section named on every field. */
export function describeForm(form: FormDef): {
	text: string;
	byRef: Map<string, SentQuestion>;
} {
	const byRef = new Map<string, SentQuestion>();
	const fields: Record<string, unknown>[] = [];
	let section = "";
	for (const item of visibleItems(form.fields)) {
		if (item.type === "section") {
			section = item.label;
			continue;
		}
		const { id: _id, hidden: _hidden, ...question } = item;
		const ref = `q${byRef.size + 1}`;
		byRef.set(ref, { field: item, section });
		fields.push({ ref, ...(section && { section }), ...question });
	}
	const { title, description } = form;
	return { text: JSON.stringify({ title, description, fields }), byRef };
}

/** Applies a change described in words. Kept questions keep their ids. */
export async function editForm(
	env: CloudflareEnv,
	change: string,
	form: FormDef,
	locale: string,
): Promise<GenerateResult> {
	const { text, byRef } = describeForm(form);
	return toResult(
		await askGemini(env, {
			system: EDIT_SYSTEM_PROMPT,
			text: `Form definition:\n${text}\n\nChange to make:\n${change}`,
			schema: GEMINI_EDIT_SCHEMA,
		}),
		(parsed) => normalizeEdit(parsed, form, byRef),
		locale,
	);
}
