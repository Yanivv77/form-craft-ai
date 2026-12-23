"use client";

import { Loader2, Sparkles, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { MAX_PROMPT_LENGTH } from "@/lib/ai/limits";
import type { AiEditSummary } from "@/lib/builder/ai-edit";

/** Changes the whole form from one description. */
export function AiEdit({
	pending,
	disabled,
	summary,
	onApply,
	onUndo,
}: {
	pending: boolean;
	disabled: boolean;
	/** What the last change did. Missing once there is nothing to undo. */
	summary?: AiEditSummary;
	/** Resolves to whether the change was made. */
	onApply: (change: string) => Promise<boolean>;
	onUndo: () => void;
}) {
	const t = useTranslations("AiEdit");
	const [change, setChange] = useState("");

	return (
		<form
			className="rounded-lg border border-border bg-card p-5"
			onSubmit={async (e) => {
				e.preventDefault();
				if (change.trim() && (await onApply(change))) setChange("");
			}}
		>
			<label
				htmlFor="ai-edit"
				className="flex items-center gap-1.5 text-sm font-medium text-foreground"
			>
				<Sparkles className="size-3.5 text-muted-foreground" />
				{t("label")}
			</label>
			<div className="mt-2.5 flex flex-col gap-2.5 sm:flex-row sm:items-end">
				<textarea
					id="ai-edit"
					className="field-input w-full flex-1 resize-none px-3.5 py-2.5 text-sm"
					rows={2}
					maxLength={MAX_PROMPT_LENGTH}
					placeholder={t("placeholder")}
					value={change}
					disabled={pending || disabled}
					onChange={(e) => setChange(e.target.value)}
				/>
				<Button
					type="submit"
					variant="secondary"
					disabled={pending || disabled || !change.trim()}
					className="h-10 gap-2 px-4"
					data-testid="ai-edit-apply"
				>
					{pending ? <Loader2 className="size-4 animate-spin" /> : null}
					{t(pending ? "applying" : "apply")}
				</Button>
			</div>
			<div role="status">
				{summary ? (
					<div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
						<span data-testid="ai-edit-summary">
							{t("summary", { ...summary })}
						</span>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={onUndo}
							className="gap-1.5"
						>
							<Undo2 className="size-3.5" />
							{t("undo")}
						</Button>
					</div>
				) : null}
			</div>
		</form>
	);
}
