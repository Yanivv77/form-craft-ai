import { askedQuestions } from "@/lib/forms/items";
import { type FormItem, MULTI_VALUE_TYPES } from "@/lib/forms/types";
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

/** Keeps what still fits, because the owner may have changed the form since. */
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

export function readAnswerDraft(formId: string, items: FormItem[]) {
	try {
		const { answers, step } = JSON.parse(
			window.sessionStorage.getItem(key(formId)) ?? "{}",
		);
		return {
			answers: fitAnswers(items, answers),
			step: Number.isInteger(step) ? Math.max(0, step) : 0,
		};
	} catch {
		return { answers: {}, step: 0 };
	}
}

export function writeAnswerDraft(formId: string, draft: AnswerDraft) {
	try {
		window.sessionStorage.setItem(key(formId), JSON.stringify(draft));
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
