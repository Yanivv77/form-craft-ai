"use server";

import { and, eq, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/auth/server";
import { getEnv } from "@/lib/cf";
import { getDb } from "@/lib/db/client";
import { forms } from "@/lib/db/schema";
import { checkForm, type FormProblem } from "@/lib/forms/check";
import { keepRemoved, visibleItems } from "@/lib/forms/items";
import { normalizeStoredLocale } from "@/lib/forms/locale";
import { getOwnedForm } from "@/lib/forms/queries";
import { newFormId } from "@/lib/ids";

export type SaveResult =
	| { id: string }
	| { error: FormProblem | "not_found" | "conflict" };

/** Persist a NEW form for the signed-in user. Returns the new id (client navigates). */
export async function saveForm(input: {
	form: unknown;
	locale: unknown;
}): Promise<SaveResult> {
	const user = await requireUser();
	const checked = checkForm(input.form);
	if ("error" in checked) return checked;

	const db = getDb(getEnv());
	const id = newFormId();
	await db.insert(forms).values({
		...checked.form,
		id,
		ownerId: user.id,
		fields: visibleItems(checked.form.fields),
		locale: normalizeStoredLocale(input.locale),
	});
	return { id };
}

/** Update an EXISTING owned form. Removed questions stay hidden so response ids resolve. */
export async function updateForm(input: {
	id: string;
	form: unknown;
	locale: unknown;
	/** The version the editor started from. Missing to overwrite whatever is there. */
	version?: string;
}): Promise<SaveResult> {
	const user = await requireUser();
	const checked = checkForm(input.form);
	if ("error" in checked) return checked;

	const db = getDb(getEnv());
	const stored = await getOwnedForm(db, input.id, user.id);
	if (!stored) return { error: "not_found" };
	if (input.version && input.version !== stored.updatedAt.toISOString()) {
		return { error: "conflict" };
	}

	const updated = await db
		.update(forms)
		.set({
			...checked.form,
			fields: keepRemoved(stored.fields, checked.form.fields),
			locale: normalizeStoredLocale(input.locale),
			updatedAt: new Date(),
		})
		.where(
			and(
				eq(forms.id, input.id),
				eq(forms.ownerId, user.id),
				// Someone may have saved since the read above. Postgres keeps
				// microseconds, a Date does not.
				sql`date_trunc('milliseconds', ${forms.updatedAt}) = ${stored.updatedAt.toISOString()}::timestamptz`,
			),
		)
		.returning({ id: forms.id });
	return updated[0] ?? { error: "conflict" };
}

/** Delete an owned form (responses cascade) and return to the dashboard. */
export async function deleteForm(formData: FormData) {
	const id = String(formData.get("id") ?? "");
	const user = await requireUser();
	const db = getDb(getEnv());
	await db
		.delete(forms)
		.where(and(eq(forms.id, id), eq(forms.ownerId, user.id)));

	const locale = await getLocale();
	redirect(`/${locale}/forms`);
}
