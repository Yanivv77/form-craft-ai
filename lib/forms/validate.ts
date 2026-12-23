import { askedQuestions } from "@/lib/forms/items";
import type { Field, FormItem } from "@/lib/forms/types";

export const MAX_ANSWER_LENGTH = 5000;

/** Each one has a text under `PublicForm.problems` in messages/. */
export type AnswerProblem =
	| "required"
	| "option"
	| "email"
	| "url"
	| "number"
	| "date"
	| "too_long"
	| "invalid";

export type Answers = Record<string, string | string[]>;

export interface ValidationResult {
	ok: boolean;
	/** Keyed by field id. */
	errors: Record<string, AnswerProblem>;
	/** The submission answers a question this form does not ask, or no longer does. */
	outdated: boolean;
	/** Cleaned answers, keyed by field id, ready to persist. */
	answers: Answers;
}

function isEmpty(value: unknown): boolean {
	if (value == null) return true;
	if (typeof value === "string") return value.trim() === "";
	if (Array.isArray(value)) return value.length === 0;
	return false;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isUrl(s: string): boolean {
	try {
		const u = new URL(s);
		return u.protocol === "http:" || u.protocol === "https:";
	} catch {
		return false;
	}
}

/** Checks a non-empty value. Returns the answer to store, or what is wrong with it. */
function readValue(
	field: Field,
	value: unknown,
): { answer: string | string[] } | { problem: AnswerProblem } {
	const options = field.options ?? [];
	if (field.type === "checkbox") {
		const picked: unknown[] = Array.isArray(value) ? value : [value];
		return picked.every((v) => typeof v === "string" && options.includes(v))
			? { answer: options.filter((option) => picked.includes(option)) }
			: { problem: "option" };
	}

	if (typeof value !== "string" && typeof value !== "number") {
		return { problem: "invalid" };
	}
	// Options are compared as they are stored, also those saved with spaces.
	if (field.type === "select" || field.type === "radio") {
		return options.includes(String(value))
			? { answer: String(value) }
			: { problem: "option" };
	}
	const answer = String(value).trim();
	if (answer.length > MAX_ANSWER_LENGTH) return { problem: "too_long" };

	switch (field.type) {
		case "email":
			return EMAIL_RE.test(answer) ? { answer } : { problem: "email" };
		case "url":
			return isUrl(answer) ? { answer } : { problem: "url" };
		case "number":
			return Number.isFinite(Number(answer))
				? { answer }
				: { problem: "number" };
		case "date":
			return DATE_RE.test(answer) && !Number.isNaN(Date.parse(answer))
				? { answer }
				: { problem: "date" };
		default:
			return { answer };
	}
}

/** Checks the answers to these questions. The public form uses it before it moves on. */
export function checkAnswers(
	questions: Field[],
	raw: Record<string, unknown>,
): Pick<ValidationResult, "errors" | "answers"> {
	const errors: ValidationResult["errors"] = {};
	const answers: Answers = {};
	for (const field of questions) {
		const value = raw[field.id];
		if (isEmpty(value)) {
			if (field.required) errors[field.id] = "required";
			continue;
		}
		const result = readValue(field, value);
		if ("problem" in result) errors[field.id] = result.problem;
		else answers[field.id] = result.answer;
	}
	return { errors, answers };
}

/**
 * Validate a raw submission against a form's fields: required, per-type
 * (email/url/number/date), option membership, array-vs-scalar shape, and
 * rejection of answers to anything the form does not ask. Answers are keyed by
 * field id.
 */
export function validateSubmission(
	items: FormItem[],
	raw: Record<string, unknown>,
): ValidationResult {
	const asked = askedQuestions(items);
	const askedIds = new Set(asked.map((f) => f.id));
	const outdated =
		asked.length === 0 || Object.keys(raw).some((id) => !askedIds.has(id));
	const { errors, answers } = checkAnswers(asked, raw);
	return {
		ok: !outdated && Object.keys(errors).length === 0,
		errors,
		outdated,
		answers,
	};
}
