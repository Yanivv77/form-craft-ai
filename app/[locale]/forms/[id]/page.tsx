import { Download, Inbox, Pencil } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { DeleteFormButton } from "@/components/forms/DeleteFormButton";
import { ResponsesTable } from "@/components/forms/ResponsesTable";
import { Button, buttonVariants } from "@/components/ui/button";
import { getOptionalUser } from "@/lib/auth/server";
import { getEnv } from "@/lib/cf";
import { getDb } from "@/lib/db/client";
import { buildColumns } from "@/lib/forms/export";
import { getOwnedForm, getResponsePage } from "@/lib/forms/queries";

// Reads per-request auth + DB via getEnv(); must not be statically prerendered.
export const dynamic = "force-dynamic";

export default async function FormOwnerPage({
	params,
	searchParams,
}: {
	params: Promise<{ locale: string; id: string }>;
	searchParams: Promise<{ page?: string }>;
}) {
	const { locale, id } = await params;
	setRequestLocale(locale);
	const t = await getTranslations("OwnerForm");

	// Not owner (or anonymous) → 404, which also avoids leaking existence.
	const user = await getOptionalUser();
	if (!user) notFound();

	const db = getDb(getEnv());
	const form = await getOwnedForm(db, id, user.id);
	if (!form) notFound();

	const { rows, total, page, pages } = await getResponsePage(
		db,
		id,
		Number((await searchParams).page),
	);
	const columns = buildColumns(form.fields, rows, (label) =>
		t("removed", { label }),
	);
	const shareHref = `/${locale}/f/${form.id}`;

	return (
		<main className="animate-rise mx-auto w-full max-w-4xl px-4 py-12">
			<div className="flex flex-wrap items-start justify-between gap-4">
				<h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
					{form.title}
				</h1>
				<div className="flex items-center gap-1">
					<Link href={`/${locale}/forms/${form.id}/edit`}>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="gap-1.5"
						>
							<Pencil className="size-3.5" />
							{t("edit")}
						</Button>
					</Link>
					<DeleteFormButton id={form.id} title={form.title} />
				</div>
			</div>

			<div className="mt-5 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-border bg-card px-4 py-3 text-sm">
				<span className="text-muted-foreground">{t("shareLink")}</span>
				<a
					className="font-medium text-primary underline-offset-4 hover:underline"
					href={shareHref}
					data-testid="share-link"
				>
					{shareHref}
				</a>
			</div>

			<div className="mt-10 flex items-center justify-between gap-3">
				<h2 className="text-lg font-medium text-foreground">
					{t("responses", { count: total })}
				</h2>
				{rows.length > 0 ? (
					<a
						href={`/api/forms/${form.id}/export?locale=${locale}`}
						data-testid="export-csv"
					>
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="gap-1.5"
						>
							<Download className="size-3.5" />
							{t("exportCsv")}
						</Button>
					</a>
				) : null}
			</div>

			{rows.length === 0 ? (
				<div
					className="mt-4 flex flex-col items-center rounded-lg border border-dashed border-border bg-card px-6 py-14 text-center"
					data-testid="no-responses"
				>
					<span className="flex size-12 items-center justify-center rounded-lg bg-muted text-muted-foreground">
						<Inbox className="size-6" />
					</span>
					<p className="mt-4 text-muted-foreground">{t("noResponses")}</p>
				</div>
			) : (
				<>
					<ResponsesTable
						key={page}
						columns={columns}
						rows={rows.map((row) => ({
							id: row.id,
							submittedAt: row.createdAt.toISOString(),
							answers: row.answers,
						}))}
					/>
					{pages > 1 ? (
						<nav
							aria-label={t("pages")}
							className="mt-4 flex items-center justify-between gap-3 text-sm"
						>
							<PageLink page={page - 1} disabled={page === 1}>
								{t("newer")}
							</PageLink>
							<span className="text-muted-foreground tabular-nums">
								{t("page", { page, pages })}
							</span>
							<PageLink page={page + 1} disabled={page === pages}>
								{t("older")}
							</PageLink>
						</nav>
					) : null}
				</>
			)}
		</main>
	);
}

function PageLink({
	page,
	disabled,
	children,
}: {
	page: number;
	disabled: boolean;
	children: ReactNode;
}) {
	if (disabled) return <span />;
	return (
		<Link
			href={`?page=${page}`}
			className={buttonVariants({ variant: "outline", size: "sm" })}
		>
			{children}
		</Link>
	);
}
