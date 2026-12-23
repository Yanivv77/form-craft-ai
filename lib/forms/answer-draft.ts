import { askedQuestions, toParts } from "@/lib/forms/items";
import { questionWording } from "@/lib/forms/revision";
import {
	type Field,
	type FormItem,
	MULTI_VALUE_TYPES,
} from "@/lib/forms/types";
import type { Answers } from "@/lib/forms/validate";

export interface AnswerDraft {
	answers: Answers;
	step: number;
}

/*
 * Answers in progress live in the tab's session storage. They survive a refresh
 * and are gone once the tab closes, so the next person on a shared computer does
 * not see them. Storage can be blocked. The form then works without drafts.
 */
const key = (formId: string) => `formcraft.answers.v1.${formId}`;

/** Keeps the answers that these questions can have. */
export function fitAnswers(items: FormItem[], stored: unknown): Answers {
	const answers = new Map(
		Object.entries(stored && typeof stored === "object" ? stored : {}),
	);
	return Object.fromEntries(
		askedQuestions(items).flatMap(
			({ id, type, options }): [string, Answers[string]][] => {
				const value: unknown = answers.get(id);
				if (MULTI_VALUE_TYPES.has(type)) {
					const picked = Array.isArray(value)
						? (options ?? []).filter((option) => value.includes(option))
						: [];
					return picked.length > 0 ? [[id, picked]] : [];
				}
				if (typeof value !== "string" || value === "") return [];
				return !options || options.includes(value) ? [[id, value]] : [];
			},
		),
	);
}

const wordings = (items: FormItem[]) =>
	Object.fromEntries(
		askedQuestions(items).map((field) => [field.id, questionWording(field)]),
	);

/**
 * The part to open and the answers to fill in. An answer to a question that was
 * reworded since is dropped, and the form opens no later than that question.
 */
export function restoreDraft(items: FormItem[], stored: unknown): AnswerDraft {
	const { answers, step, asked } = (stored ?? {}) as Record<string, unknown>;
	const before = new Map(Object.entries(asked ?? {}));
	const isSame = (field: Field) =>
		before.get(field.id) === questionWording(field);

	const same = askedQuestions(items).filter(isSame);
	const parts = toParts(items);
	const changed = parts.findIndex(({ questions }) => !questions.every(isSame));
	const last = changed < 0 ? parts.length - 1 : changed;
	return {
		answers: fitAnswers(same, answers),
		step: Number.isInteger(step)
			? Math.max(0, Math.min(step as number, last))
			: 0,
	};
}

export function readAnswerDraft(formId: string, items: FormItem[]) {
	try {
		const stored = window.sessionStorage.getItem(key(formId));
		return restoreDraft(items, JSON.parse(stored ?? "null"));
	} catch {
		return { answers: {}, step: 0 };
	}
}

export function writeAnswerDraft(
	formId: string,
	items: FormItem[],
	draft: AnswerDraft,
) {
	try {
		window.sessionStorage.setItem(
			key(formId),
			JSON.stringify({ ...draft, asked: wordings(items) }),
		);
	} catch {
		// Blocked or full: the form still works.
	}
}

export function clearAnswerDraft(formId: string) {
	try {
		window.sessionStorage.removeItem(key(formId));
	} catch {
		// Nothing was stored.
	}
}
