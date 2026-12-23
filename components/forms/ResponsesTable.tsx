"use client";

import { Dialog } from "@base-ui/react/dialog";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { LocalTime } from "@/components/forms/LocalTime";
import { Button } from "@/components/ui/button";
import { type Column, formatCell } from "@/lib/forms/export";
import type { Answers } from "@/lib/forms/validate";

export interface TableRow {
	id: string;
	submittedAt: string;
	answers: Answers;
}

/** One row per response. Its date opens the whole response, because long forms do not fit in a table. */
export function ResponsesTable({
	columns,
	rows,
}: {
	columns: Column[];
	rows: TableRow[];
}) {
	const t = useTranslations("OwnerForm");
	const [open, setOpen] = useState(false);
	// Stays set while the dialog closes, so its content does not vanish first.
	const [index, setIndex] = useState(0);
	const row = rows[index];

	return (
		<>
			<div className="mt-4 overflow-x-auto rounded-lg border border-border bg-card">
				<table
					className="w-full border-separate border-spacing-0 text-sm"
					data-testid="responses-table"
				>
					<thead>
						<tr className="[&>th]:border-b [&>th]:border-border [&>th]:bg-muted [&>th]:px-4 [&>th]:py-3 [&>th]:text-start [&>th]:font-medium [&>th]:text-foreground">
							<th scope="col" className="sticky start-0 whitespace-nowrap">
								{t("submitted")}
							</th>
							{columns.map((col) => (
								<th key={col.id} scope="col">
									<span title={col.label} className="block max-w-60 truncate">
										{col.label}
									</span>
								</th>
							))}
						</tr>
					</thead>
					<tbody>
						{rows.map((r, i) => (
							<tr
								key={r.id}
								className="group [&:last-child>td]:border-b-0 [&>td]:border-b [&>td]:border-border [&>td]:px-4 [&>td]:py-3 [&>td]:align-top"
							>
								<td className="sticky start-0 bg-card whitespace-nowrap">
									<button
										type="button"
										onClick={() => {
											setIndex(i);
											setOpen(true);
										}}
										className="cursor-pointer rounded-sm font-medium text-primary tabular-nums underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
										data-testid="open-response"
									>
										<LocalTime iso={r.submittedAt} />
									</button>
								</td>
								{columns.map((col) => (
									<td key={col.id} className="text-foreground tabular-nums">
										<span dir="auto" className="block max-w-60 truncate">
											{formatCell(r.answers[col.id])}
										</span>
									</td>
								))}
							</tr>
						))}
					</tbody>
				</table>
			</div>

			<Dialog.Root open={open} onOpenChange={setOpen}>
				<Dialog.Portal>
					<Dialog.Backdrop className="fixed inset-0 z-50 bg-foreground/20 transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
					<Dialog.Popup
						className="fixed top-1/2 left-1/2 z-50 flex max-h-[90dvh] w-[calc(100vw-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-border bg-card outline-none transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0"
						data-testid="response"
					>
						<div className="border-b border-border px-6 py-4">
							<Dialog.Title className="text-lg font-semibold tracking-tight text-foreground">
								{t("response")}
							</Dialog.Title>
							<Dialog.Description className="mt-0.5 text-sm text-muted-foreground tabular-nums">
								{row ? <LocalTime iso={row.submittedAt} /> : null}
							</Dialog.Description>
						</div>
						<dl
							key={row?.id}
							className="flex min-h-0 flex-col gap-4 overflow-y-auto px-6 py-5 text-sm"
						>
							{columns.map((col) => {
								const answer = formatCell(row?.answers[col.id]);
								return (
									<div key={col.id}>
										<dt dir="auto" className="text-muted-foreground">
											{col.label}
										</dt>
										<dd
											dir="auto"
											className={`mt-0.5 break-words whitespace-pre-wrap ${answer ? "text-foreground" : "text-muted-foreground"}`}
										>
											{answer || t("noAnswer")}
										</dd>
									</div>
								);
							})}
						</dl>
						<div className="flex items-center justify-between gap-2 border-t border-border px-6 py-3">
							<div className="flex gap-1">
								<Button
									type="button"
									variant="ghost"
									size="icon"
									disabled={index === 0}
									onClick={() => setIndex(index - 1)}
									aria-label={t("previousResponse")}
								>
									<ChevronLeft className="rtl:rotate-180" />
								</Button>
								<Button
									type="button"
									variant="ghost"
									size="icon"
									disabled={index >= rows.length - 1}
									onClick={() => setIndex(index + 1)}
									aria-label={t("nextResponse")}
								>
									<ChevronRight className="rtl:rotate-180" />
								</Button>
							</div>
							<Dialog.Close
								render={<Button type="button" variant="outline" size="sm" />}
							>
								{t("close")}
							</Dialog.Close>
						</div>
					</Dialog.Popup>
				</Dialog.Portal>
			</Dialog.Root>
		</>
	);
}
