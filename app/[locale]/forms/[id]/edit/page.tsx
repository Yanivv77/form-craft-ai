import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { Builder } from "@/components/builder/Builder";
import { aiUsesLeft } from "@/lib/ai/guards";
import { getOptionalUser } from "@/lib/auth/server";
import { getEnv } from "@/lib/cf";
import { getDb } from "@/lib/db/client";
import { visibleItems } from "@/lib/forms/items";
import { getOwnedForm } from "@/lib/forms/queries";

// Reads per-request auth + DB; must not be statically prerendered.
export const dynamic = "force-dynamic";

export default async function EditFormPage({
	params,
}: {
	params: Promise<{ locale: string; id: string }>;
}) {
	const { locale, id } = await params;
	setRequestLocale(locale);

	const user = await getOptionalUser();
	if (!user) notFound();

	const db = getDb(getEnv());
	const [form, usesLeft] = await Promise.all([
		getOwnedForm(db, id, user.id),
		aiUsesLeft(db, user.id),
	]);
	if (!form) notFound();

	return (
		<main>
			<Builder
				locale={locale}
				formId={form.id}
				version={form.updatedAt.toISOString()}
				aiUsesLeft={usesLeft}
				initialForm={{
					title: form.title,
					description: form.description,
					fields: visibleItems(form.fields),
				}}
				initialLocale={form.locale}
			/>
		</main>
	);
}
