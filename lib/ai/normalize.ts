import { asksForPassword } from "@/lib/forms/password";
import { MAX_OPTIONS, MAX_QUESTIONS } from "@/lib/forms/schema";
import {
	CHOICE_TYPES,
	FIELD_TYPES,
	type Field,
	type FieldType,
	type FormDef,
	type FormItem,
	TEXT_LIKE_TYPES,
} from "@/lib/forms/types";
import { newFieldId } from "@/lib/ids";

// Map common model synonyms to canonical field types.
const TYPE_SYNONYMS: Record<string, FieldType> = {
	text: "short_text",
	"short text": "short_text",
	string: "short_text",
	input: "short_text",
	name: "short_text",
	textarea: "long_text",
	"long text": "long_text",
	paragraph: "long_text",
	multiline: "long_text",
	comment: "long_text",
	mail: "email",
	"e-mail": "email",
	link: "url",
	website: "url",
	uri: "url",
	num: "number",
	integer: "number",
	float: "number",
	decimal: "number",
	datetime: "date",
	day: "date",
	dropdown: "select",
	"single select": "select",
	single_select: "select",
	"multiple choice": "radio",
	multiple_choice: "radio",
	choice: "radio",
	option: "radio",
	checkboxes: "checkbox",
	"multi select": "checkbox",
	multi_select: "checkbox",
	multiselect: "checkbox",
};

function canonicalType(raw: unknown): FieldType | null {
	if (typeof raw !== "string") return null;
	const key = raw.trim().toLowerCase();
	if ((FIELD_TYPES as readonly string[]).includes(key)) return key as FieldType;
	return TYPE_SYNONYMS[key] ?? null;
}

function normalizeOptions(raw: unknown): string[] {
	if (!Array.isArray(raw)) return [];
	const seen = new Set<string>();
	const result: string[] = [];
	for (const item of raw) {
		const opt = String(item).trim();
		if (!opt || seen.has(opt)) continue;
		seen.add(opt);
		result.push(opt);
		if (result.length >= MAX_OPTIONS) break;
	}
	return result;
}

/** Normalize one raw model field into a clean Field, or null if unusable. */
export function normalizeField(raw: unknown): Field | null {
	if (!raw || typeof raw !== "object") return null;
	const r = raw as Record<string, unknown>;

	const label = typeof r.label === "string" ? r.label.trim() : "";
	if (!label) return null;
	if (String(r.type).trim().toLowerCase() === "password") return null;

	let type = canonicalType(r.type) ?? "short_text";
	const options = normalizeOptions(r.options);

	// A choice field with no usable options is demoted to free text.
	if (CHOICE_TYPES.has(type) && options.length === 0) type = "short_text";

	const field: Field = {
		id: newFieldId(),
		label,
		type,
		required: r.required === true,
	};

	if (CHOICE_TYPES.has(type)) field.options = options;
	if (
		TEXT_LIKE_TYPES.has(type) &&
		typeof r.placeholder === "string" &&
		r.placeholder.trim()
	) {
		field.placeholder = r.placeholder.trim();
	}

	return asksForPassword(field) ? null : field;
}

interface Entry {
	field: Field;
	ref?: string;
	section: string;
}

/** The usable fields of a model reply, in order, with what the model said about each. */
function readEntries(raw: unknown): Entry[] {
	const entries: Entry[] = [];
	let section = "";
	for (const item of Array.isArray(raw) ? raw : []) {
		if (entries.length >= MAX_QUESTIONS) break;
		const field = normalizeField(item);
		if (!field) continue;
		const said = item as { ref?: unknown; section?: unknown };
		// Without a section of its own, a field stays with the one before it.
		section =
			(typeof said.section === "string" && said.section.trim()) || section;
		const ref = typeof said.ref === "string" ? said.ref : undefined;
		entries.push({ field, ref, section });
	}
	return entries;
}

function readTexts(raw: unknown) {
	const r = (raw && typeof raw === "object" ? raw : {}) as Record<
		string,
		unknown
	>;
	return {
		title: typeof r.title === "string" ? r.title.trim() : "",
		description: typeof r.description === "string" ? r.description.trim() : "",
		entries: readEntries(r.fields),
	};
}

const heading = (label: string): FormItem => ({
	id: newFieldId(),
	type: "section",
	label,
});

/**
 * Turn untrusted model output into a clean FormDef: map type synonyms, demote
 * choice-without-options to text, assign Web-Crypto ids, strip placeholders on
 * non-text types, and clamp to the field/option caps. Always returns a value;
 * the caller Zod-validates the result.
 *
 * The model names the section on every field, so fields that share a name are
 * collected under one heading even if the model scattered them. A single
 * section needs no heading.
 */
export function normalizeFormDef(raw: unknown): FormDef {
	const { title, description, entries } = readTexts(raw);
	const sections = Map.groupBy(entries, ({ section }) => section);
	return {
		title: title || "Untitled form",
		description,
		fields: [...sections].flatMap(([label, group]) => [
			...(label && sections.size > 1 ? [heading(label)] : []),
			...group.map(({ field }) => field),
		]),
	};
}

/** A question as the model saw it, with the title of its section. */
export interface SentQuestion {
	field: Field;
	section: string;
}

/**
 * Finds the question each returned field stands for, because its saved answers
 * follow the id. Only the same text counts. A model that reorders and renames
 * may number the refs anew, so a ref cannot prove that a renamed field is the
 * same question. It then becomes a new one, and the old one keeps its answers.
 * Questions with the same text are told apart by section, then by ref.
 */
function matchQuestions(
	entries: Entry[],
	byRef: ReadonlyMap<string, SentQuestion>,
): Map<Entry, string> {
	const ids = new Map<Entry, string>();
	const free = new Set(byRef.values());
	const claim = (find: (entry: Entry) => SentQuestion | undefined) => {
		for (const entry of entries) {
			if (ids.has(entry)) continue;
			const question = find(entry);
			if (!question || !free.delete(question)) continue;
			ids.set(entry, question.field.id);
		}
	};
	const samePlace = (entry: Entry, sent?: SentQuestion) =>
		sent?.field.label === entry.field.label && sent.section === entry.section;

	claim((entry) => {
		const sent = byRef.get(entry.ref ?? "");
		return samePlace(entry, sent) ? sent : undefined;
	});
	claim((entry) => [...free].find((sent) => samePlace(entry, sent)));
	// Moved to another section, or the section was renamed.
	const all = [...byRef.values()];
	claim(({ field: { label } }) => {
		const isOnly =
			entries.filter(({ field }) => field.label === label).length === 1;
		const sent = all.filter(({ field }) => field.label === label);
		return isOnly && sent.length === 1 ? sent[0] : undefined;
	});
	return ids;
}

/** Like normalizeFormDef, for a changed form. Keeps the order, every heading, and the ids of kept questions. */
export function normalizeEdit(
	raw: unknown,
	current: FormDef,
	byRef: ReadonlyMap<string, SentQuestion>,
): FormDef {
	const { title, description, entries } = readTexts(raw);
	const ids = matchQuestions(entries, byRef);
	return {
		title: title || current.title,
		description,
		fields: entries.flatMap((entry, i) => {
			const { field, section } = entry;
			const startsSection = section !== (entries[i - 1]?.section ?? "");
			return [
				...(startsSection ? [heading(section)] : []),
				{ ...field, id: ids.get(entry) ?? field.id },
			];
		}),
	};
}

/** Detected content locale (lowercased BCP-47-ish), or the fallback. */
export function detectLocale(raw: unknown, fallback = "en"): string {
	const r = raw as Record<string, unknown> | null;
	const value =
		r && typeof r.locale === "string" ? r.locale.trim().toLowerCase() : "";
	// Keep the primary subtag only (e.g. "en-US" → "en"); guard the shape.
	const primary = value.split(/[-_]/)[0];
	return /^[a-z]{2,3}$/.test(primary) ? primary : fallback;
}
