import { expect, test } from "@playwright/test";
import { describeForm } from "@/lib/ai/generate";
import { normalizeEdit, normalizeFormDef } from "@/lib/ai/normalize";
import { summarizeEdit } from "@/lib/builder/ai-edit";
import { fitAnswers, restoreDraft } from "@/lib/forms/answer-draft";
import { checkForm } from "@/lib/forms/check";
import { buildColumns } from "@/lib/forms/export";
import { keepRemoved, toParts } from "@/lib/forms/items";
import { asksForPassword } from "@/lib/forms/password";
import { formRevision, questionWordings } from "@/lib/forms/revision";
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
	const asks = (label: string, placeholder?: string) =>
		asksForPassword({ label, placeholder, type: "short_text" });
	for (const label of [
		"Password",
		"Enter your password:",
		"Password (min. 8 characters)",
		"Your Google password",
		"What is your email password?",
		"Enter password to continue",
		"Choose a password for your account",
		"Enter your password to sign up",
		"Email and password",
		"שם משתמש וסיסמה",
		"סיסמה",
		"הזינו סיסמה",
		"סיסמת החשבון שלך",
		"מה הסיסמה למייל שלך?",
		"בחרו סיסמה לחשבון",
	])
		expect(asks(label), label).toBe(true);
	expect(asks("Account details", "Enter your password")).toBe(true);
	for (const label of [
		"What makes a strong password?",
		"What is a password?",
		"What is your definition of a password?",
		"סיסמת הבחירות",
		"Do you use a password manager?",
		"Password (how often do you change it?)",
		"How often do you change your password?",
		"איך שומרים על סיסמה?",
		"מהי סיסמה חזקה?",
		"כמה פעמים החלפתם סיסמה?",
	])
		expect(asks(label), label).toBe(false);
});

test("a form can have 40 questions", () => {
	const forty = Array.from({ length: 40 }, (_, i) => question(`q${i}`));
	expect(checkForm(formOf(heading("s"), ...forty))).toHaveProperty("form");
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
	for (const id of ["s", "gone", "never"]) {
		const late = validateSubmission(items, { mail: "a@b.com", [id]: "x" });
		expect(late, id).toMatchObject({ ok: false, outdated: true });
	}
	// Forms saved before options were trimmed.
	const old = question("old", { type: "radio", options: [" Yes ", "No"] });
	expect(validateSubmission([old], { old: " Yes " }).ok).toBe(true);
	// Nothing to answer, so nothing to send.
	expect(
		validateSubmission([question("p", { label: "Password" })], {}).ok,
	).toBe(false);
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

/** Sends a form through describeForm and back, with a change by the model. */
function aiEdit(
	current: FormDef,
	change: (fields: Record<string, unknown>[]) => unknown[],
) {
	const { text, byRef } = describeForm(current);
	const sent = JSON.parse(text);
	return normalizeEdit(
		{ ...sent, fields: change(sent.fields) },
		current,
		byRef,
	);
}
const outline = (form: FormDef) =>
	form.fields.map((item) =>
		item.type === "section" ? `# ${item.label}` : item.id,
	);

test("an AI edit that changes nothing brings the same form back", () => {
	for (const current of [
		formOf(question("a"), question("b")),
		formOf(heading("s", "Only"), question("a")),
		formOf(
			question("first"),
			heading("s1", "Day"),
			question("a"),
			heading("s2", "Two"),
			question("b"),
			heading("s3", "Day"),
			question("c"),
		),
	]) {
		const same = aiEdit(current, (fields) => fields);
		expect(outline(same)).toEqual(outline(current));
		expect(summarizeEdit(current, same)).toEqual({
			added: 0,
			changed: 0,
			removed: 0,
			sections: "same",
		});
	}
});

test("saved answers follow their question through an AI edit", () => {
	const current = formOf(
		question("name", { label: "Name" }),
		question("age", { label: "Age", type: "number" }),
		question("city", { label: "City" }),
		question("old", { hidden: true }),
	);
	const edit = (change: Parameters<typeof aiEdit>[1]) =>
		(aiEdit(current, change).fields as Field[]).map(({ id, label }) => [
			label,
			["name", "age", "city"].includes(id) ? id : "new",
		]);

	// Reordered, with the refs numbered anew.
	expect(
		edit(([name, age, city]) => [
			{ ...age, ref: "q1" },
			{ ...city, ref: "q2" },
			{ ...name, ref: "q3" },
		]),
	).toEqual([
		["Age", "age"],
		["City", "city"],
		["Name", "name"],
	]);
	// Reordered and renamed at once, a copy, and an invented ref. Nothing proves
	// which question these are, so none of them gets anyone's answers.
	expect(
		edit(([name, age]) => [
			{ ...age, ref: "q1", label: "Years" },
			{ ...name, ref: "q2", label: "Full name" },
			name,
			{ ...name },
			{ ref: "q99", label: "Invented" },
		]),
	).toEqual([
		["Years", "new"],
		["Full name", "new"],
		["Name", "name"],
		["Name", "new"],
		["Invented", "new"],
	]);
	expect(describeForm(current).text).not.toContain("Label old");
});

test("questions with the same text are told apart by section", () => {
	const current = formOf(
		heading("p", "Parent"),
		question("parent", { label: "Name" }),
		heading("c", "Child"),
		question("child", { label: "Name" }),
	);
	const swapped = aiEdit(current, ([parent, child]) => [
		{ ...child, ref: "q1" },
		{ ...parent, ref: "q2" },
	]);
	expect(outline(swapped)).toEqual(["# Child", "child", "# Parent", "parent"]);
	expect(
		buildColumns(current.fields, [], String).map(({ label }) => label),
	).toEqual(["Parent: Name", "Child: Name"]);
});

test("a removed question stays in storage, worded as it was", () => {
	const stored = [
		question("a", { label: "Allergies" }),
		question("b"),
		question("old", { hidden: true }),
	];
	expect(keepRemoved(stored, [question("b", { label: "New" })])).toEqual([
		question("b", { label: "New" }),
		question("a", { label: "Allergies", hidden: true }),
		question("old", { hidden: true }),
	]);
});

test("a reworded question loses its saved answer and is shown again", async () => {
	const before = [
		question("a", { label: "Agree to be contacted?" }),
		heading("s"),
		question("b"),
	];
	const asked = Object.fromEntries(questionWordings(before));
	const stored = { answers: { a: "Yes", b: "Hi" }, step: 1, asked };
	expect(restoreDraft(before, stored)).toEqual({
		answers: { a: "Yes", b: "Hi" },
		step: 1,
	});

	const after = [
		question("a", { label: "Agree to be charged?" }),
		...before.slice(1),
	];
	expect(restoreDraft(after, stored)).toEqual({
		answers: { b: "Hi" },
		step: 0,
	});
	expect(await formRevision(after)).not.toBe(await formRevision(before));
	// The same question under another heading is another question.
	const moved = [before[0], heading("s", "Child"), before[2]];
	expect(restoreDraft(moved, stored)).toEqual({
		answers: { a: "Yes" },
		step: 1,
	});
	expect(await formRevision(moved)).not.toBe(await formRevision(before));
	expect(
		await formRevision([question("b"), question("a", { placeholder: "x" })]),
	).toBe(await formRevision([question("a"), question("b")]));
	for (const nothing of [null, {}, { answers: 1, step: "x", asked: [] }]) {
		expect(restoreDraft(before, nothing)).toEqual({ answers: {}, step: 0 });
	}
});

test("both languages have the same texts", () => {
	const keys = (value: unknown, path = ""): string[] =>
		value && typeof value === "object" && !Array.isArray(value)
			? Object.entries(value).flatMap(([key, v]) => keys(v, `${path}.${key}`))
			: [path];
	expect(keys(he).sort()).toEqual(keys(en).sort());
});
