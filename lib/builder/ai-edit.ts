import { isQuestion, visibleQuestions } from "@/lib/forms/items";
import type { Field, FormDef } from "@/lib/forms/types";

export interface AiEditSummary {
	added: number;
	changed: number;
	removed: number;
	/** Whether a heading was added, renamed, moved, or removed. */
	sections: "changed" | "same";
}

const content = ({ label, type, required, placeholder, options }: Field) =>
	JSON.stringify([label, type, required, placeholder ?? "", options ?? []]);

const headings = (form: FormDef) =>
	JSON.stringify(
		form.fields.filter((item) => !isQuestion(item)).map(({ label }) => label),
	);

/** Tells the owner what an AI change did to the form. */
export function summarizeEdit(before: FormDef, after: FormDef): AiEditSummary {
	const old = new Map(visibleQuestions(before.fields).map((q) => [q.id, q]));
	const now = visibleQuestions(after.fields);
	const kept = now.filter(({ id }) => old.has(id));
	return {
		added: now.length - kept.length,
		changed: kept.filter((q) => {
			const was = old.get(q.id);
			return was && content(was) !== content(q);
		}).length,
		removed: old.size - kept.length,
		sections: headings(before) === headings(after) ? "same" : "changed",
	};
}
