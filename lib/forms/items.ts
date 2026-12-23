import { asksForPassword } from "@/lib/forms/password";
import type { Field, FormItem } from "@/lib/forms/types";

export const isQuestion = (item: FormItem): item is Field =>
	item.type !== "section";

/** Everything the owner sees in the editor: headings and questions still in use. */
export const visibleItems = (items: FormItem[]): FormItem[] =>
	items.filter((item) => !isQuestion(item) || !item.hidden);

export const visibleQuestions = (items: FormItem[]): Field[] =>
	items.filter(isQuestion).filter((field) => !field.hidden);

/** The questions a respondent gets. Forms saved before the password rule may still hold one. */
export const askedQuestions = (items: FormItem[]): Field[] =>
	visibleQuestions(items).filter((field) => !asksForPassword(field));

/**
 * What to store when a saved form changes. A question that is gone from the new
 * list stays, hidden and worded as it was, because responses refer to it.
 */
export function keepRemoved(stored: FormItem[], next: FormItem[]): FormItem[] {
	const visible = visibleItems(next);
	const kept = new Set(visible.map(({ id }) => id));
	return [
		...visible,
		...stored
			.filter(isQuestion)
			.filter(({ id }) => !kept.has(id))
			.map((question) => ({ ...question, hidden: true })),
	];
}

export interface Part {
	id: string;
	/** Empty for questions that come before the first heading. */
	title: string;
	questions: Field[];
}

/** Splits a form at its headings. A heading with no questions under it is left out. */
export function toParts(items: FormItem[]): Part[] {
	const asked = new Set(askedQuestions(items));
	const parts: Part[] = [{ id: "start", title: "", questions: [] }];
	for (const item of items) {
		if (!isQuestion(item)) {
			parts.push({ id: item.id, title: item.label, questions: [] });
		} else if (asked.has(item)) {
			parts[parts.length - 1].questions.push(item);
		}
	}
	return parts.filter((part) => part.questions.length > 0);
}
