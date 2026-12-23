import { and, count, desc, eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { forms, responses } from "@/lib/db/schema";

/** Public read — anyone can fetch a form to render its public page. */
export async function getPublicForm(db: Db, id: string) {
	const rows = await db.select().from(forms).where(eq(forms.id, id)).limit(1);
	return rows[0] ?? null;
}

/** Owner-scoped read — ownership is in the WHERE clause, so non-owners get null. */
export async function getOwnedForm(db: Db, id: string, ownerId: string) {
	const rows = await db
		.select()
		.from(forms)
		.where(and(eq(forms.id, id), eq(forms.ownerId, ownerId)))
		.limit(1);
	return rows[0] ?? null;
}

/** All forms owned by a user, newest first. */
export async function listFormsByOwner(db: Db, ownerId: string) {
	return db
		.select()
		.from(forms)
		.where(eq(forms.ownerId, ownerId))
		.orderBy(desc(forms.updatedAt));
}

/** All responses for a form, newest first. */
export async function listResponses(db: Db, formId: string) {
	return responsesOf(db, formId);
}

const RESPONSES_PER_PAGE = 50;

/** One page of responses, newest first. Asking past the end gives the last page. */
export async function getResponsePage(db: Db, formId: string, asked: number) {
	const wanted = Math.max(1, Math.trunc(asked) || 1);
	const load = (page: number) =>
		responsesOf(db, formId)
			.limit(RESPONSES_PER_PAGE)
			.offset((page - 1) * RESPONSES_PER_PAGE);
	const [[{ total }], rows] = await Promise.all([
		db
			.select({ total: count() })
			.from(responses)
			.where(eq(responses.formId, formId)),
		load(wanted),
	]);
	const pages = Math.max(1, Math.ceil(total / RESPONSES_PER_PAGE));
	if (wanted <= pages) return { rows, total, page: wanted, pages };
	return { rows: await load(pages), total, page: pages, pages };
}

const responsesOf = (db: Db, formId: string) =>
	db
		.select()
		.from(responses)
		.where(eq(responses.formId, formId))
		// The id settles the order of responses from the same moment, so none is
		// shown on two pages.
		.orderBy(desc(responses.createdAt), desc(responses.id))
		.$dynamic();
