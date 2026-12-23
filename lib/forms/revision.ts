import { toParts } from "@/lib/forms/items";
import type { FormItem } from "@/lib/forms/types";

/**
 * What a respondent answers to, by question id. An answer counts only for this
 * exact wording. The section is part of it: "Name" under "Parent" is not "Name"
 * under "Child".
 */
export const questionWordings = (items: FormItem[]): Map<string, string> =>
	new Map(
		toParts(items).flatMap(({ title, questions }) =>
			questions.map(({ id, label, type, options }) => [
				id,
				JSON.stringify([title, label, type, options ?? []]),
			]),
		),
	);

/**
 * Stands for the questions as a respondent sees them. The public form sends it
 * back, so an answer is never stored under a question that was reworded after
 * the page was opened. Order and hints do not matter.
 */
export async function formRevision(items: FormItem[]): Promise<string> {
	const questions = [...questionWordings(items)].sort(([a], [b]) =>
		a < b ? -1 : 1,
	);
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(JSON.stringify(questions)),
	);
	return Array.from(new Uint8Array(digest).slice(0, 12))
		.map((byte) => byte.toString(16).padStart(2, "0"))
		.join("");
}
