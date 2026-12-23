import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";
import { LogoMark } from "@/app/_components/Logo";
import { toFormId } from "@/lib/form-id";
import { forms } from "@/lib/server";
import LiveForm from "./LiveForm";

type Props = { params: Promise<{ formid: string }> };

// The page and its metadata both need the form. This reads it once.
const getForm = cache(async (rawId: string) => {
  const id = toFormId(rawId);
  return id === undefined ? undefined : forms().getPublic(id);
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const form = await getForm((await params).formid);
  if (!form) return {};
  const title = form.definition.formTitle || undefined;
  const description = form.definition.formHeading || undefined;
  return { title, description, openGraph: { title, description } };
}

export default async function LiveFormPage({ params }: Props) {
  const form = await getForm((await params).formid);
  if (!form) notFound();
  const t = await getTranslations("liveForm");

  return (
    <div className="flex min-h-screen items-center justify-center px-4 pb-24 pt-8 sm:p-12 sm:pb-24" style={{ backgroundImage: form.background }}>
      <LiveForm form={form} />
      <Link
        className="fixed bottom-5 left-5 flex items-center gap-2 rounded-lg border bg-card py-2 pe-3 ps-2 text-[13px] font-medium text-foreground shadow-sm transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        href="/"
      >
        <LogoMark className="size-6" />
        {t("buildYourOwn")}
      </Link>
    </div>
  );
}
