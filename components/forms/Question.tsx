import type { ReactNode } from "react";
import { CHOICE_TYPES, type Field } from "@/lib/forms/types";

export const questionId = (fieldId: string) => `question-${fieldId}`;
export const problemId = (fieldId: string) => `problem-${fieldId}`;

/** A question's text, its control, and what is wrong with the answer. */
export function Question({
	field,
	label = field.label,
	requiredText,
	problem,
	children,
}: {
	field: Field;
	label?: string;
	/** Says what the star means to someone who cannot see it. */
	requiredText: string;
	problem?: string;
	children: ReactNode;
}) {
	// Radio buttons and checkboxes have a label each, so the question names the group.
	const isGroup = CHOICE_TYPES.has(field.type) && field.type !== "select";
	const text = (
		<>
			{label}
			{field.required ? (
				<>
					<span aria-hidden className="ms-1 text-destructive">
						*
					</span>
					<span className="sr-only"> {requiredText}</span>
				</>
			) : null}
		</>
	);
	const textClass = "text-sm font-medium text-foreground";
	const content = (
		<>
			{children}
			{problem ? (
				<p
					id={problemId(field.id)}
					className="mt-2 text-sm text-destructive"
					data-testid="answer-problem"
				>
					{problem}
				</p>
			) : null}
		</>
	);

	return isGroup ? (
		<fieldset
			id={questionId(field.id)}
			aria-describedby={problem ? problemId(field.id) : undefined}
		>
			<legend className={`mb-2 ${textClass}`}>{text}</legend>
			{content}
		</fieldset>
	) : (
		<div id={questionId(field.id)}>
			<label htmlFor={field.id} className={`mb-2 block ${textClass}`}>
				{text}
			</label>
			{content}
		</div>
	);
}
