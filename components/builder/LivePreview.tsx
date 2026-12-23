"use client";

import { Eye } from "lucide-react";
import { useTranslations } from "next-intl";
import { FieldControl } from "@/components/forms/FieldControl";
import { Question } from "@/components/forms/Question";
import { toParts } from "@/lib/forms/items";
import type { FormDef } from "@/lib/forms/types";

/** Read-only render of the current FormDef — what a respondent would see. */
export function LivePreview({ form }: { form: FormDef }) {
	const t = useTranslations("Preview");
	const tForm = useTranslations("PublicForm");
	const parts = toParts(form.fields);

	return (
		<div
			className="rounded-lg border border-border bg-card p-6 sm:p-7"
			data-testid="live-preview"
		>
			<span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
				<Eye className="size-3.5" />
				{t("eyebrow")}
			</span>

			<h2 className="mt-4 text-xl font-semibold tracking-tight text-foreground">
				{form.title || t("untitledForm")}
			</h2>
			{form.description ? (
				<p className="mt-2 text-sm leading-relaxed text-muted-foreground">
					{form.description}
				</p>
			) : null}

			{parts.length === 0 ? (
				<div className="mt-6 rounded-lg border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
					{t("empty")}
				</div>
			) : (
				parts.map((part, i) => (
					<section key={part.id} className="mt-6 flex flex-col gap-5">
						{parts.length > 1 ? (
							<div className="border-t border-border pt-5">
								<p className="text-xs text-muted-foreground tabular-nums">
									{tForm("step", { step: i + 1, total: parts.length })}
								</p>
								{part.title ? (
									<h3 className="mt-1 font-semibold text-foreground">
										{part.title}
									</h3>
								) : null}
							</div>
						) : null}
						{part.questions.map((field) => (
							<Question
								key={field.id}
								field={field}
								label={field.label || t("untitledQuestion")}
								requiredText={tForm("required")}
							>
								<FieldControl field={field} disabled />
							</Question>
						))}
					</section>
				))
			)}
		</div>
	);
}
