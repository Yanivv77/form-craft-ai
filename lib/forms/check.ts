import { isQuestion, visibleQuestions } from "@/lib/forms/items";
import { asksForPassword } from "@/lib/forms/password";
import { formDefSchema, MAX_QUESTIONS } from "@/lib/forms/schema";
import { CHOICE_TYPES, type FormDef, type FormItem } from "@/lib/forms/types";
import { newFieldId } from "@/lib/ids";

/** Each one has a text under `FormProblems` in messages/. */
export type FormProblem =
	| "invalid"
	| "empty_title"
	| "empty_label"
	| "no_options"
	| "no_questions"
	| "too_many_questions"
	| "password_question";

/** Turns untrusted input into a form that can be stored, or says what to fix. */
export function checkForm(
	input: unknown,
): { form: FormDef } | { error: FormProblem } {
	const parsed = formDefSchema.safeParse(input);
	if (!parsed.success) {
		const paths = parsed.error.issues.map((issue) => issue.path);
		if (paths.some((path) => path[0] === "title")) {
			return { error: "empty_title" };
		}
		if (paths.some((path) => path[2] === "label")) {
			return { error: "empty_label" };
		}
		return { error: "invalid" };
	}

	const seen = new Set<string>();
	const fields = parsed.data.fields.map((item): FormItem => {
		const id = seen.has(item.id) ? newFieldId() : item.id;
		seen.add(id);
		if (!isQuestion(item) || !item.options) return { ...item, id };
		const options = item.options.map((option) => option.trim()).filter(Boolean);
		return { ...item, id, options: [...new Set(options)] };
	});

	const questions = visibleQuestions(fields);
	if (questions.length === 0) return { error: "no_questions" };
	if (questions.length > MAX_QUESTIONS) return { error: "too_many_questions" };
	if (questions.some((q) => CHOICE_TYPES.has(q.type) && !q.options?.length)) {
		return { error: "no_options" };
	}
	if (questions.some(asksForPassword)) return { error: "password_question" };
	return { form: { ...parsed.data, fields } };
}
