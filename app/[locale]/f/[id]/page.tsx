import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { cache } from "react";
import { PublicForm } from "@/components/forms/PublicForm";
import { loadMessages } from "@/i18n/messages";
import { localeDirection } from "@/i18n/routing";
import { getEnv } from "@/lib/cf";
import { getDb } from "@/lib/db/client";
import { visibleItems } from "@/lib/forms/items";
import { getPublicForm } from "@/lib/forms/queries";
import { formRevision } from "@/lib/forms/revision";

// Reads per-request DB via getEnv(); must not be statically prerendered.
export const dynamic = "force-dynamic";

type Props = { params: Promise<{ locale: string; id: string }> };

/** The page and its title need the same form, so one request reads it once. */
const loadForm = cache((id: string) => getPublicForm(getDb(getEnv()), id));

/** The form's own name, for the browser tab and for link previews in chats. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
	const form = await loadForm((await params).id);
	if (!form) return {};
	const { title } = form;
	const description = form.description || undefined;
	return { title, description, openGraph: { title, description } };
}

export default async function PublicFormPage({ params }: Props) {
	const { locale, id } = await params;
	setRequestLocale(locale);

	const form = await loadForm(id);
	if (!form) notFound();

	// Render in the FORM's own language + direction, independent of the viewer's
	// UI locale, so a shared Hebrew form is RTL + Hebrew for everyone.
	const dir = localeDirection(form.locale);
	const messages = await loadMessages(form.locale);

	return (
		<main className="px-4" dir={dir} lang={form.locale}>
			<NextIntlClientProvider locale={form.locale} messages={messages}>
				<PublicForm
					formId={form.id}
					title={form.title}
					description={form.description}
					fields={visibleItems(form.fields)}
					revision={await formRevision(form.fields)}
				/>
			</NextIntlClientProvider>
		</main>
	);
}
