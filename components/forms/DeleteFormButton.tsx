"use client";

import { AlertDialog } from "@base-ui/react/alert-dialog";
import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { deleteForm } from "@/lib/forms/actions";

/** Asks before deleting, because the responses go with the form for good. */
export function DeleteFormButton({
	id,
	title,
	compact,
}: {
	id: string;
	title: string;
	/** Only the icon on small screens. */
	compact?: boolean;
}) {
	const t = useTranslations("DeleteForm");

	return (
		<AlertDialog.Root>
			<AlertDialog.Trigger
				render={
					<Button
						type="button"
						variant="ghost"
						size="sm"
						aria-label={t("delete")}
						className="gap-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
					/>
				}
			>
				<Trash2 className="size-3.5" />
				<span className={compact ? "hidden sm:inline" : undefined}>
					{t("delete")}
				</span>
			</AlertDialog.Trigger>
			<AlertDialog.Portal>
				<AlertDialog.Backdrop className="fixed inset-0 z-50 bg-foreground/20 transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
				<AlertDialog.Popup className="fixed top-1/2 left-1/2 z-50 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-card p-6 outline-none transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
					<AlertDialog.Title className="text-lg font-semibold tracking-tight text-foreground">
						{t("title", { title })}
					</AlertDialog.Title>
					<AlertDialog.Description className="mt-1.5 text-sm text-muted-foreground">
						{t("description")}
					</AlertDialog.Description>
					<form action={deleteForm} className="mt-6 flex justify-end gap-2">
						<input type="hidden" name="id" value={id} />
						<AlertDialog.Close
							render={<Button type="button" variant="outline" size="lg" />}
						>
							{t("cancel")}
						</AlertDialog.Close>
						<Button type="submit" variant="destructive" size="lg">
							{t("confirm")}
						</Button>
					</form>
				</AlertDialog.Popup>
			</AlertDialog.Portal>
		</AlertDialog.Root>
	);
}
