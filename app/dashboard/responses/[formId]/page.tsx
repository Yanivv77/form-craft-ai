import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { toFormId } from "@/lib/form-id";
import { RESPONSES_PER_PAGE } from "@/lib/limits";
import { forms, requireOwner } from "@/lib/server";
import ExportButton from "../_components/ExportButton";
import ResponseTable from "../_components/ResponseTable";

type Props = { params: Promise<{ formId: string }>; searchParams: Promise<{ page?: string | string[] }> };

export default async function FormResponses({ params, searchParams }: Props) {
  const owner = await requireOwner();
  const id = toFormId((await params).formId);
  const form = id && (await forms().getOwned(owner, id));
  if (!form) notFound();

  const page = toFormId(String((await searchParams).page ?? 1)) ?? 1;
  const [t, { responses, total }] = await Promise.all([
    getTranslations("dashboard.responses"),
    forms().pageOfResponses(owner, form.id, page),
  ]);
  const pages = Math.max(1, Math.ceil(total / RESPONSES_PER_PAGE));
  if (page > pages) notFound();

  return (
    <div className="mx-auto max-w-[1200px] p-4 sm:p-8">
      <Link
        href="/dashboard/responses"
        className="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" /> {t("title")}
      </Link>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 dir="auto" className="text-balance text-2xl font-semibold tracking-tight sm:text-3xl">{form.definition.formTitle}</h1>
          <p className="mt-1 tabular-nums text-muted-foreground">{t("count", { count: total })}</p>
        </div>
        {total > 0 && <ExportButton formId={form.id} />}
      </div>

      {total === 0 ? (
        <p className="mt-6 rounded-xl border bg-card px-5 py-12 text-center text-muted-foreground">{t("empty")}</p>
      ) : (
        <ResponseTable key={page} definition={form.definition} responses={responses} />
      )}

      {pages > 1 && (
        <nav aria-label={t("title")} className="mt-4 flex items-center justify-between gap-4">
          <PageLink page={page - 1} enabled={page > 1}>
            <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" /> {t("newer")}
          </PageLink>
          <span className="text-sm tabular-nums text-muted-foreground">{t("page", { page, pages })}</span>
          <PageLink page={page + 1} enabled={page < pages}>
            {t("older")} <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
          </PageLink>
        </nav>
      )}
    </div>
  );
}

function PageLink({ page, enabled, children }: { page: number; enabled: boolean; children: React.ReactNode }) {
  if (!enabled) return <Button variant="outline" size="sm" className="gap-1.5" disabled>{children}</Button>;
  return (
    <Button asChild variant="outline" size="sm" className="gap-1.5">
      <Link href={`?page=${page}`}>{children}</Link>
    </Button>
  );
}
