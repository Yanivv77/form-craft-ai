import { askedQuestions } from "@/lib/forms/items";
import type { Field, FormItem } from "@/lib/forms/types";

/** What a respondent answers to. An answer counts only for this exact wording. */
export const questionWording = ({ label, type, options }: Field) =>
	JSON.stringify([label, type, options ?? []]);

/**
 * Stands for the questions as a respondent sees them. The public form sends it
 * back, so an answer is never stored under a question that was reworded after
 * the page was opened. Order, headings, and hints do not matter.
 */
export async function formRevision(items: FormItem[]): Promise<string> {
	const questions = askedQuestions(items)
		.map((field) => [field.id, questionWording(field)])
		.sort(([a], [b]) => (a < b ? -1 : 1));
	const digest = await crypto.subtle.digest(
		"SHA-256",
		new TextEncoder().encode(JSON.stringify(questions)),
	);
	return Array.from(new Uint8Array(digest).slice(0, 12))
		.map((byte) => byte.toString(16).padStart(2, "0"))
		.join("");
}
