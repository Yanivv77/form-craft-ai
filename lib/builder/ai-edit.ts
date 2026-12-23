import { isQuestion, visibleQuestions } from "@/lib/forms/items";
import type { Field, FormDef, FormItem } from "@/lib/forms/types";

export interface AiEditSummary {
	added: number;
	changed: number;
	removed: number;
}

const content = ({ label, type, required, placeholder, options }: Field) =>
	JSON.stringify([label, type, required, placeholder ?? "", options ?? []]);

/**
 * Takes the form the AI returned and brings back what it never saw. A saved form
 * keeps its removed questions, hidden, because responses may still refer to them.
 */
export function applyAiEdit(
	current: FormDef,
	next: FormDef,
	isSaved: boolean,
): { form: FormDef; summary: AiEditSummary } {
	const before = new Map(
		visibleQuestions(current.fields).map((q) => [q.id, q]),
	);
	const after = new Set<string>();
	const summary: AiEditSummary = { added: 0, changed: 0, removed: 0 };
	for (const question of visibleQuestions(next.fields)) {
		after.add(question.id);
		const old = before.get(question.id);
		if (!old) summary.added++;
		else if (content(old) !== content(question)) summary.changed++;
	}

	const removed = [...before.values()].filter(({ id }) => !after.has(id));
	summary.removed = removed.length;
	const hidden: FormItem[] = isSaved
		? [
				...current.fields.filter((item) => isQuestion(item) && item.hidden),
				...removed.map((question) => ({ ...question, hidden: true })),
			]
		: [];
	return { form: { ...next, fields: [...next.fields, ...hidden] }, summary };
}
