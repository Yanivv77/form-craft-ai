import { isQuestion, visibleQuestions } from "@/lib/forms/items";
import type { FormItem } from "@/lib/forms/types";
import type { Answers } from "@/lib/forms/validate";

export interface Column {
	id: string;
	label: string;
}

export interface ResponseRow {
	createdAt: Date;
	answers: Answers;
}

/** Turns a removed question's text into its column title, in the owner's language. */
export type RemovedLabel = (label: string) => string;

/**
 * Columns for the responses table / CSV = the union of the form's current
 * fields and any field ids that appear in stored answers. This keeps answers to
 * removed (hidden) or hard-deleted fields visible instead of silently dropping
 * them. Order: visible fields, then removed fields that have data, then orphans.
 * Questions with the same text get the title of their section in front.
 */
export function buildColumns(
	items: FormItem[],
	rows: Pick<ResponseRow, "answers">[],
	removedLabel: RemovedLabel,
): Column[] {
	const answeredIds = new Set(rows.flatMap((row) => Object.keys(row.answers)));
	const questions = items.filter(isQuestion);
	const known = new Set(questions.map(({ id }) => id));

	const visible = visibleQuestions(items);
	const sectionOf = new Map<string, string>();
	let section = "";
	for (const item of items) {
		if (isQuestion(item)) sectionOf.set(item.id, section);
		else section = item.label;
	}
	const isRepeated = (label: string) =>
		visible.filter((other) => other.label === label).length > 1;

	return [
		...visible.map(({ id, label }) => {
			const title = isRepeated(label) && sectionOf.get(id);
			return { id, label: title ? `${title}: ${label}` : label };
		}),
		...questions
			.filter(({ id, hidden }) => hidden && answeredIds.has(id))
			.map(({ id, label }) => ({ id, label: removedLabel(label || id) })),
		// Orphan answer ids (no matching field at all) — label by id.
		...[...answeredIds]
			.filter((id) => !known.has(id))
			.map((id) => ({ id, label: id })),
	];
}

/** Render one answer cell for display (arrays joined). */
export function formatCell(value: string | string[] | undefined): string {
	if (value == null) return "";
	return Array.isArray(value) ? value.join(", ") : value;
}

/**
 * Escape a CSV cell. Guards against spreadsheet formula injection by prefixing a
 * single quote to any cell that begins with = + - @ (or tab/CR), then quotes as
 * needed.
 */
export function escapeCsvCell(raw: string): string {
	let v = raw ?? "";
	const needsGuard = /^[=+\-@\t\r]/.test(v);
	if (needsGuard) v = `'${v}`;
	if (needsGuard || /[",\n\r]/.test(v)) {
		v = `"${v.replace(/"/g, '""')}"`;
	}
	return v;
}

/** A moment as `2026-12-23 14:05`, which spreadsheets read as a date. */
const csvDate = (date: Date) =>
	date.toISOString().slice(0, 16).replace("T", " ");

/** Build a UTF-8 (BOM-prefixed) CSV from union columns + responses. */
export function toCsv(
	columns: Column[],
	rows: ResponseRow[],
	submittedLabel: string,
): string {
	const lines = [
		[submittedLabel, ...columns.map((c) => c.label)],
		...rows.map((row) => [
			csvDate(row.createdAt),
			...columns.map((c) => formatCell(row.answers[c.id])),
		]),
	].map((cells) => cells.map(escapeCsvCell).join(","));
	// Leading BOM so Excel reads UTF-8 (Hebrew-safe). CRLF line endings.
	return `\uFEFF${lines.join("\r\n")}\r\n`;
}
