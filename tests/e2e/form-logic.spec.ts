import { expect, test } from "@playwright/test";
import { describeForm } from "@/lib/ai/generate";
import { normalizeFormDef } from "@/lib/ai/normalize";
import { applyAiEdit } from "@/lib/builder/ai-edit";
import { fitAnswers } from "@/lib/forms/answer-draft";
import { checkForm } from "@/lib/forms/check";
import { toParts } from "@/lib/forms/items";
import { asksForPassword } from "@/lib/forms/password";
import type { Field, FormDef, FormItem } from "@/lib/forms/types";
import { validateSubmission } from "@/lib/forms/validate";
import en from "@/messages/en.json";
import he from "@/messages/he.json";

// Pure logic. No browser or server.

const question = (id: string, more: Partial<Field> = {}): Field => ({
	id,
	label: `Label ${id}`,
	type: "short_text",
	required: false,
	...more,
});
const heading = (id: string, label = `Part ${id}`): FormItem => ({
	id,
	type: "section",
	label,
});
const formOf = (...fields: FormItem[]): FormDef => ({
	title: "Form",
	description: "",
	fields,
});

test("a form splits into parts at its headings, empty ones left out", () => {
	const parts = toParts([
		question("a"),
		heading("empty"),
		heading("s"),
		question("b"),
		question("gone", { hidden: true }),
		question("p", { label: "Password" }),
		question("c"),
		heading("last"),
	]);
	expect(
		parts.map(({ title, questions }) => [title, questions.map((q) => q.id)]),
	).toEqual([
		["", ["a"]],
		["Part s", ["b", "c"]],
	]);
});

test("AI sections become headings, scattered ones are brought together", () => {
	const { fields } = normalizeFormDef({
		title: "T",
		fields: [
			{ label: "A", section: "2" },
			{ label: "B", section: "1" },
			{ label: "C", section: "2" },
			{ label: "D" },
			{ label: "E", type: "password", section: "1" },
		],
	});
	expect(fields.map(({ label }) => label)).toEqual([
		"2",
		"A",
		"C",
		"D",
		"1",
		"B",
	]);
	const single = normalizeFormDef({ fields: [{ label: "A", section: "X" }] });
	expect(single.fields).toHaveLength(1);
});

test("only questions that ask for a password itself are refused", () => {
	const asks = (label: string) =>
		asksForPassword({ label, type: "short_text" });
	for (const label of [
		"Password",
		"Enter your password:",
		"סיסמה",
		"הזינו סיסמה",
	])
		expect(asks(label), label).toBe(true);
	for (const label of [
		"What makes a strong password?",
		"Do you use a password manager?",
		"איך שומרים על סיסמה?",
	])
		expect(asks(label), label).toBe(false);
});

test("removed questions do not count towards the limit", () => {
	const forty = Array.from({ length: 40 }, (_, i) => question(`q${i}`));
	const removed = Array.from({ length: 20 }, (_, i) =>
		question(`r${i}`, { hidden: true }),
	);
	expect(checkForm(formOf(...forty, ...removed))).toHaveProperty("form");
	expect(checkForm(formOf(...forty, question("x")))).toEqual({
		error: "too_many_questions",
	});
});

test("checkForm says what to fix", () => {
	const error = (form: unknown) => checkForm(form);
	expect(error({ ...formOf(question("a")), title: " " })).toEqual({
		error: "empty_title",
	});
	expect(error(formOf(question("a", { label: " " })))).toEqual({
		error: "empty_label",
	});
	expect(error(formOf(heading("s", ""), question("a")))).toEqual({
		error: "empty_label",
	});
	expect(error(formOf(heading("s")))).toEqual({ error: "no_questions" });
	expect(
		error(formOf(question("a", { type: "radio", options: [" "] }))),
	).toEqual({ error: "no_options" });
	expect(error(formOf(question("a", { label: "Password" })))).toEqual({
		error: "password_question",
	});
	expect(error({ fields: "nope" })).toHaveProperty("error");
});

test("checkForm tidies options and gives repeated ids a new one", () => {
	const result = checkForm(
		formOf(
			question("a", { type: "radio", options: [" Yes ", "Yes", "", "No"] }),
			question("a"),
		),
	);
	if ("error" in result) throw new Error(result.error);
	const [first, second] = result.form.fields as Field[];
	expect(first.options).toEqual(["Yes", "No"]);
	expect(second.id).not.toBe("a");
});

test("answers are checked and tidied by type", () => {
	const items = [
		heading("s"),
		question("mail", { type: "email", required: true }),
		question("many", { type: "checkbox", options: ["A", "B"] }),
		question("gone", { required: true, hidden: true }),
	];
	expect(
		validateSubmission(items, {
			mail: " a@b.com ",
			many: ["B", "A", "A"],
			gone: "late",
		}),
	).toEqual({
		ok: true,
		errors: {},
		outdated: false,
		answers: { mail: "a@b.com", many: ["A", "B"] },
	});
	expect(validateSubmission(items, { many: ["C"] }).errors).toEqual({
		mail: "required",
		many: "option",
	});
	expect(validateSubmission(items, { mail: "a@b.com", s: "x" }).outdated).toBe(
		true,
	);
	expect(
		validateSubmission([question("t")], { t: "x".repeat(5001) }).errors,
	).toEqual({ t: "too_long" });
});

test("saved answers that no longer fit the form are left out", () => {
	const items = [
		question("text"),
		question("one", { type: "radio", options: ["A"] }),
		question("many", { type: "checkbox", options: ["A", "B"] }),
	];
	expect(
		fitAnswers(items, {
			text: "  kept as typed ",
			one: "Removed option",
			many: ["B", "Removed option"],
			deleted: "x",
		}),
	).toEqual({ text: "  kept as typed ", many: ["B"] });
	expect(fitAnswers(items, null)).toEqual({});
});

test("an AI edit keeps the ids of kept questions and hides removed ones", () => {
	const current = formOf(
		heading("s1", "One"),
		question("a"),
		heading("s2", "Two"),
		question("b"),
		question("old", { hidden: true }),
	);
	const { text, idsByRef } = describeForm(current);
	const sent = JSON.parse(text);
	expect(sent.fields.map((f: { section: string }) => f.section)).toEqual([
		"One",
		"Two",
	]);
	expect(text).not.toContain("old");

	const next = normalizeFormDef(
		{
			title: "Form",
			fields: [
				{ ...sent.fields[0], label: "Renamed" },
				{ ...sent.fields[0], label: "Copy" },
				{ ref: "q99", label: "Invented ref" },
			],
		},
		idsByRef,
	);
	const saved = applyAiEdit(current, next, true);
	expect(saved.summary).toEqual({ added: 2, changed: 1, removed: 1 });
	const questions = saved.form.fields.filter(
		(item): item is Field => item.type !== "section",
	);
	expect(questions[0]).toMatchObject({ id: "a", label: "Renamed" });
	expect(
		questions
			.filter((q) => q.hidden)
			.map((q) => q.id)
			.sort(),
	).toEqual(["b", "old"]);
	expect(applyAiEdit(current, next, false).form.fields).toHaveLength(
		next.fields.length,
	);
});

test("both languages have the same texts", () => {
	const keys = (value: unknown, path = ""): string[] =>
		value && typeof value === "object" && !Array.isArray(value)
			? Object.entries(value).flatMap(([key, v]) => keys(v, `${path}.${key}`))
			: [path];
	expect(keys(he).sort()).toEqual(keys(en).sort());
});
