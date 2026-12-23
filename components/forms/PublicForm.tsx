"use client";

import { ArrowLeft, CheckCircle2, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { SubmitReply } from "@/app/api/forms/[id]/responses/route";
import { FieldControl } from "@/components/forms/FieldControl";
import { problemId, Question, questionId } from "@/components/forms/Question";
import { Button } from "@/components/ui/button";
import {
	clearAnswerDraft,
	fitAnswers,
	readAnswerDraft,
	writeAnswerDraft,
} from "@/lib/forms/answer-draft";
import { askedQuestions, toParts } from "@/lib/forms/items";
import type { FormItem } from "@/lib/forms/types";
import {
	type AnswerProblem,
	type Answers,
	checkAnswers,
} from "@/lib/forms/validate";

type Problems = Record<string, AnswerProblem>;

/** What is filled in on the page itself, also from before the page was ready. */
function typedAnswers(form: HTMLFormElement, items: FormItem[]): Answers {
	const data = new FormData(form);
	return fitAnswers(
		items,
		Object.fromEntries(
			askedQuestions(items).map(({ id, type }) => [
				id,
				type === "checkbox" ? data.getAll(id) : data.get(id),
			]),
		),
	);
}

export function PublicForm({
	formId,
	title,
	description,
	fields,
	revision,
}: {
	formId: string;
	title: string;
	description: string;
	fields: FormItem[];
	/** See formRevision. */
	revision: string;
}) {
	const t = useTranslations("PublicForm");
	const parts = toParts(fields);
	const [answers, setAnswers] = useState<Answers>({});
	const [step, setStep] = useState(0);
	const [restored, setRestored] = useState(false);
	const [problems, setProblems] = useState<Problems>({});
	const [failure, setFailure] = useState<"error" | "tooMany" | "outdated">();
	const [submitting, setSubmitting] = useState(false);
	const [done, setDone] = useState(false);
	const form = useRef<HTMLFormElement>(null);

	const part = parts[step];
	const isLast = step >= parts.length - 1;

	// The server cannot see the draft, so the form starts empty. Whatever was
	// typed before this runs wins over the draft.
	// biome-ignore lint/correctness/useExhaustiveDependencies: restore once, on load
	useEffect(() => {
		const draft = readAnswerDraft(formId, fields);
		const typed = form.current ? typedAnswers(form.current, fields) : {};
		setAnswers({ ...draft.answers, ...typed });
		setStep(draft.step);
		setRestored(true);
	}, []);

	useEffect(() => {
		if (restored && !done) {
			writeAnswerDraft(formId, fields, { answers, step });
		}
	}, [restored, done, formId, fields, answers, step]);

	function setAnswer(id: string, value: string | string[]) {
		setAnswers((prev) => ({ ...prev, [id]: value }));
		setProblems(({ [id]: _fixed, ...others }) => others);
	}

	function toggleOption(id: string, option: string, checked: boolean) {
		const picked = answers[id];
		const others = (Array.isArray(picked) ? picked : []).filter(
			(o) => o !== option,
		);
		setAnswer(id, checked ? [...others, option] : others);
	}

	function goTo(next: number) {
		flushSync(() => {
			setStep(next);
			setFailure(undefined);
		});
		form.current?.scrollIntoView({ block: "start" });
		form.current
			?.querySelector<HTMLElement>("[data-part-start]")
			?.focus({ preventScroll: true });
	}

	/** Opens the part with the first problem and puts the cursor there. */
	function showProblems(found: Problems) {
		const isFound = ({ id }: { id: string }) => Object.hasOwn(found, id);
		const target = parts.findIndex(({ questions }) => questions.some(isFound));
		const first = parts[target]?.questions.find(isFound);
		if (!first) return setFailure("outdated");
		flushSync(() => {
			setProblems(found);
			setStep(target);
		});
		const question = document.getElementById(questionId(first.id));
		question?.scrollIntoView({ block: "center" });
		question
			?.querySelector<HTMLElement>("input, select, textarea")
			?.focus({ preventScroll: true });
	}

	async function onSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (submitting || !restored) return;
		setFailure(undefined);

		const { errors } = checkAnswers(
			isLast ? askedQuestions(fields) : part.questions,
			answers,
		);
		if (Object.keys(errors).length > 0) return showProblems(errors);
		if (!isLast) return goTo(step + 1);

		setSubmitting(true);
		try {
			const res = await fetch(`/api/forms/${formId}/responses`, {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ answers, revision }),
			});
			const reply = (await res.json()) as SubmitReply;
			// The controls are off while sending, and the cursor may go to one next.
			setSubmitting(false);
			if ("ok" in reply) {
				setDone(true);
				clearAnswerDraft(formId);
				window.scrollTo({ top: 0 });
			} else if (reply.error === "answers") {
				showProblems(reply.answers ?? {});
			} else if (reply.error === "too_many") {
				setFailure("tooMany");
			} else {
				setFailure(reply.error === "outdated" ? "outdated" : "error");
			}
		} catch {
			setSubmitting(false);
			setFailure("error");
		}
	}

	if (done) {
		return (
			<div
				className="animate-rise mx-auto my-16 max-w-xl rounded-lg border border-border bg-card p-10 text-center"
				data-testid="thank-you"
				role="status"
			>
				<span className="mx-auto flex size-14 items-center justify-center rounded-lg bg-primary/10 text-primary">
					<CheckCircle2 className="size-7" />
				</span>
				<h1 className="mt-5 text-2xl font-semibold tracking-tight text-foreground">
					{t("thanksTitle")}
				</h1>
				<p className="mt-2 text-muted-foreground">{t("thanksBody")}</p>
			</div>
		);
	}

	return (
		<form
			ref={form}
			onSubmit={onSubmit}
			noValidate
			// Until the page is ready the browser itself would send the form, and by
			// default it puts the answers in the address.
			method="post"
			className="animate-rise mx-auto my-12 max-w-xl scroll-mt-20 rounded-lg border border-border bg-card p-6 sm:p-9"
		>
			<h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
				{title}
			</h1>
			{description && step === 0 ? (
				<p className="mt-2.5 leading-relaxed text-muted-foreground">
					{description}
				</p>
			) : null}

			{parts.length > 1 ? (
				<div className="mt-6">
					<p
						data-part-start={part?.title ? undefined : true}
						tabIndex={-1}
						className="text-sm text-muted-foreground tabular-nums outline-none"
						data-testid="form-step"
					>
						{t("step", { step: step + 1, total: parts.length })}
					</p>
					<div aria-hidden className="mt-2 flex gap-1.5">
						{parts.map(({ id }, i) => (
							<span
								key={id}
								className={`h-1 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-muted"}`}
							/>
						))}
					</div>
				</div>
			) : null}

			{part?.title ? (
				<h2
					data-part-start
					tabIndex={-1}
					className="mt-8 text-lg font-semibold text-foreground outline-none"
				>
					{part.title}
				</h2>
			) : null}

			<div className="mt-6 flex flex-col gap-6">
				{part?.questions.map((field) => {
					const problem = problems[field.id];
					return (
						<Question
							key={field.id}
							field={field}
							requiredText={t("required")}
							problem={problem && t(`problems.${problem}`)}
						>
							<FieldControl
								field={field}
								value={answers[field.id]}
								disabled={submitting}
								describedBy={problem && problemId(field.id)}
								onValue={(v) => setAnswer(field.id, v)}
								onToggle={(opt, checked) =>
									toggleOption(field.id, opt, checked)
								}
							/>
						</Question>
					);
				})}
			</div>

			{failure ? (
				<p
					className="mt-6 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
					role="alert"
				>
					{t(failure)}
				</p>
			) : null}

			<div className="mt-8 flex flex-wrap items-center gap-3">
				{step > 0 ? (
					<Button
						type="button"
						variant="outline"
						disabled={submitting}
						onClick={() => goTo(step - 1)}
						className="h-11 gap-2 px-5 text-[0.95rem]"
					>
						<ArrowLeft className="size-4 rtl:rotate-180" />
						{t("back")}
					</Button>
				) : null}
				<Button
					type="submit"
					size="lg"
					disabled={submitting || !restored || !part}
					className="h-11 flex-1 gap-2 px-6 text-[0.95rem] sm:flex-none"
				>
					{submitting ? <Loader2 className="size-4 animate-spin" /> : null}
					{t(submitting ? "submitting" : isLast ? "submit" : "next")}
				</Button>
			</div>
		</form>
	);
}
