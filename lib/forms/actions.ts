"use server";

import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getLocale } from "next-intl/server";
import { requireUser } from "@/lib/auth/server";
import { getEnv } from "@/lib/cf";
import { getDb } from "@/lib/db/client";
import { forms } from "@/lib/db/schema";
import { checkForm, type FormProblem } from "@/lib/forms/check";
import { visibleItems } from "@/lib/forms/items";
import { normalizeStoredLocale } from "@/lib/forms/locale";
import { newFormId } from "@/lib/ids";

export type SaveResult = { id: string } | { error: FormProblem | "not_found" };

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
		// New form has no responses yet, so removed (hidden) fields can be dropped.
		fields: visibleItems(checked.form.fields),
		locale: normalizeStoredLocale(input.locale),
	});
	return { id };
}

/** Update an EXISTING owned form. Keeps hidden fields so response ids resolve. */
export async function updateForm(input: {
	id: string;
	form: unknown;
	locale: unknown;
}): Promise<SaveResult> {
	const user = await requireUser();
	const checked = checkForm(input.form);
	if ("error" in checked) return checked;

	const updated = await getDb(getEnv())
		.update(forms)
		.set({
			...checked.form,
			locale: normalizeStoredLocale(input.locale),
			updatedAt: new Date(),
		})
		.where(and(eq(forms.id, input.id), eq(forms.ownerId, user.id)))
		.returning({ id: forms.id });
	return updated[0] ?? { error: "not_found" };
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
