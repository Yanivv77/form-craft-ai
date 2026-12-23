"use client";

import {
	ArrowLeft,
	ArrowRight,
	ArrowUp,
	Heading,
	Loader2,
	Plus,
	Sparkles,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { GenerateProblem, GenerateReply } from "@/app/api/generate/route";
import { AiEdit } from "@/components/builder/AiEdit";
import {
	FieldEditor,
	labelInputId,
	SectionEditor,
} from "@/components/builder/FieldEditor";
import { LivePreview } from "@/components/builder/LivePreview";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { MAX_AI_USES, MAX_PROMPT_LENGTH } from "@/lib/ai/limits";
import { authClient, useSession } from "@/lib/auth/client";
import { type AiEditSummary, summarizeEdit } from "@/lib/builder/ai-edit";
import {
	clearDraft,
	loadDraft,
	saveDraft,
	stashPendingSave,
	takePendingSave,
} from "@/lib/builder/draft";
import { saveForm, updateForm } from "@/lib/forms/actions";
import type { FormProblem } from "@/lib/forms/check";
import { isQuestion, visibleQuestions } from "@/lib/forms/items";
import { MAX_ITEMS, MAX_QUESTIONS } from "@/lib/forms/schema";
import {
	CHOICE_TYPES,
	type Field,
	type FieldType,
	type FormDef,
	type FormItem,
	TEXT_LIKE_TYPES,
} from "@/lib/forms/types";
import { newFieldId } from "@/lib/ids";

const controlClass = "field-input px-3.5 py-2.5 text-sm";

type Step = "create" | "edit" | "preview";
type SaveProblem = FormProblem | "not_found" | "conflict" | "failed";
type AiProblem = GenerateProblem | "network";

function defaultField(): Field {
	return { id: newFieldId(), label: "", type: "short_text", required: false };
}

export function Builder({
	locale,
	initialForm,
	initialLocale,
	formId,
	version,
	aiUsesLeft,
}: {
	locale: string;
	initialForm?: FormDef;
	initialLocale?: string;
	formId?: string;
	/** Which version of a saved form this is, to notice changes from elsewhere. */
	version?: string;
	/** Null for guests, who have a daily limit instead. */
	aiUsesLeft: number | null;
}) {
	const t = useTranslations("Builder");
	const tHeader = useTranslations("Header");
	const tField = useTranslations("FieldEditor");
	const tSave = useTranslations("FormProblems");
	const router = useRouter();
	const { data: session } = useSession();
	const isEditing = Boolean(formId);

	const [form, setForm] = useState<FormDef>(
		initialForm ?? { title: t("untitledTitle"), description: "", fields: [] },
	);
	const [contentLocale, setContentLocale] = useState(initialLocale ?? locale);
	const [step, setStep] = useState<Step>(isEditing ? "edit" : "create");
	const [idea, setIdea] = useState("");
	const [generating, setGenerating] = useState(false);
	const [aiProblem, setAiProblem] = useState<AiProblem>();
	const [usesLeft, setUsesLeft] = useState(aiUsesLeft);
	/** The form before the last AI change, until something else changes it. */
	const [undo, setUndo] = useState<{
		form: FormDef;
		locale: string;
		summary: AiEditSummary;
	}>();
	const [saving, setSaving] = useState(false);
	const [saveProblem, setSaveProblem] = useState<SaveProblem>();
	const hydrated = useRef(false);

	// Hydrate the anonymous draft, and finish a save that was interrupted by the
	// sign-in round trip (return URL carries ?save=1).
	useEffect(() => {
		if (isEditing || hydrated.current) return;
		hydrated.current = true;

		const returning =
			new URLSearchParams(window.location.search).get("save") === "1";

		if (!returning) {
			const draft = loadDraft();
			if (draft) {
				setForm(draft.form);
				setContentLocale(draft.locale);
				// A draft with real questions resumes on the editor, not the blank
				// create card.
				if (draft.form.fields.length > 0) setStep("edit");
			}
			return;
		}

		// The draft goes back into the editor before anything can fail, so a save
		// that does not work out loses nothing.
		window.history.replaceState({}, "", window.location.pathname);
		const draft = takePendingSave() ?? loadDraft();
		if (!draft) return;
		setForm(draft.form);
		setContentLocale(draft.locale);
		setStep("preview");
		(async () => {
			const session = await authClient.getSession();
			if (!session.data) return;
			setSaving(true);
			const res = await saveForm(draft);
			if ("error" in res) {
				setSaveProblem(res.error);
				setSaving(false);
				return;
			}
			clearDraft();
			router.push(`/forms/${res.id}`);
		})().catch(() => {
			setSaveProblem("failed");
			setSaving(false);
		});
	}, [isEditing, router]);

	// Mirror the home builder to localStorage on every change.
	useEffect(() => {
		if (isEditing || !hydrated.current) return;
		saveDraft({ form, locale: contentLocale });
	}, [form, contentLocale, isEditing]);

	/** Every change made by hand goes through here. It ends the chance to undo the AI. */
	function edit(change: (form: FormDef) => FormDef) {
		setForm(change);
		setUndo(undefined);
		setSaveProblem(undefined);
	}

	const editItems = (change: (items: FormItem[]) => FormItem[]) =>
		edit((f) => ({ ...f, fields: change(f.fields) }));

	const updateItem = (id: string, patch: Partial<Field>) =>
		editItems((items) =>
			items.map((item) =>
				item.id === id ? ({ ...item, ...patch } as FormItem) : item,
			),
		);

	function changeType(field: Field, type: FieldType) {
		updateItem(field.id, {
			type,
			options: !CHOICE_TYPES.has(type)
				? undefined
				: field.options && field.options.length >= 2
					? field.options
					: [1, 2].map((n) => tField("option", { n })),
			placeholder: TEXT_LIKE_TYPES.has(type) ? field.placeholder : undefined,
		});
	}

	/** Adds an item under another one, or at the end, and puts the cursor in it. */
	function addItem(item: FormItem, belowId?: string) {
		flushSync(() =>
			editItems((items) => {
				const at = items.findIndex(({ id }) => id === belowId);
				return at < 0 ? [...items, item] : items.toSpliced(at + 1, 0, item);
			}),
		);
		document.getElementById(labelInputId(item.id))?.focus();
	}

	// Saving keeps the removed questions of a saved form, for its responses.
	const removeItem = (id: string) =>
		editItems((items) => items.filter((item) => item.id !== id));

	const moveItem = (id: string, dir: -1 | 1) =>
		editItems((items) => {
			const from = items.findIndex((item) => item.id === id);
			const other = items[from + dir];
			if (from < 0 || !other) return items;
			return items.with(from, other).with(from + dir, items[from]);
		});

	/** One call to the AI: a new form, or with `current` a change to that form. */
	async function askAi(prompt: string, current?: FormDef) {
		setGenerating(true);
		setAiProblem(undefined);
		try {
			const res = await fetch("/api/generate", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify({ prompt, form: current, locale: contentLocale }),
			});
			const reply = (await res.json()) as GenerateReply;
			if ("error" in reply) {
				setAiProblem(reply.error);
				if (reply.error === "user_limit") setUsesLeft(0);
				return null;
			}
			setUsesLeft(reply.usesLeft);
			setContentLocale(reply.locale);
			return reply.form;
		} catch {
			setAiProblem("network");
			return null;
		} finally {
			setGenerating(false);
		}
	}

	async function onGenerate() {
		if (!idea.trim() || generating) return;
		const generated = await askAi(idea);
		if (!generated) return;
		edit(() => generated);
		setStep("edit");
	}

	async function onAiEdit(change: string): Promise<boolean> {
		if (generating) return false;
		const next = await askAi(change, form);
		if (!next) return false;
		edit(() => next);
		setUndo({
			form,
			locale: contentLocale,
			summary: summarizeEdit(form, next),
		});
		return true;
	}

	function onUndo() {
		if (!undo) return;
		setContentLocale(undo.locale);
		edit(() => undo.form);
	}

	/** Saves and leaves the page. Returns what went wrong, if anything did. */
	async function save(overwrite: boolean): Promise<SaveProblem | undefined> {
		try {
			if (formId) {
				const res = await updateForm({
					id: formId,
					form,
					locale: contentLocale,
					version: overwrite ? undefined : version,
				});
				if ("error" in res) return res.error;
				router.push(`/forms/${formId}`);
				return;
			}

			const session = await authClient.getSession();
			if (session.data) {
				const res = await saveForm({ form, locale: contentLocale });
				if ("error" in res) return res.error;
				clearDraft();
				router.push(`/forms/${res.id}`);
				return;
			}

			// Anonymous: stash the draft, sign in, then auto-complete on return. The
			// button works again, because the browser's back button may return here.
			setSaving(false);
			stashPendingSave({ form, locale: contentLocale });
			const { error } = await authClient.signIn.social({
				provider: "google",
				callbackURL: `/${locale}?save=1`,
			});
			return error ? "failed" : undefined;
		} catch {
			return "failed";
		}
	}

	async function onSave(overwrite = false) {
		if (saving) return;
		setSaving(true);
		const problem = await save(overwrite);
		setSaveProblem(problem);
		// After a save the button stays off until the next page opens. A second
		// click would save the form twice.
		if (problem) setSaving(false);
	}

	const items = form.fields;
	const questionCount = visibleQuestions(form.fields).length;
	const canPreview = questionCount > 0;
	const hasRoom = items.length < MAX_ITEMS;
	const isFull = !hasRoom || questionCount >= MAX_QUESTIONS;
	const aiUsedUp = usesLeft === 0;
	const signedIn = Boolean(session);
	const examples = t.raw("examples") as string[];

	// Quiet category chips — neutral, matching the brand's single cobalt accent.
	const pill = (cls: string) => (chunks: ReactNode) => (
		<span className={`rounded-md px-1.5 py-0.5 font-medium ${cls}`}>
			{chunks}
		</span>
	);
	const chip = pill("bg-secondary text-secondary-foreground");

	const aiNotice = (
		<>
			{aiProblem ? (
				<p
					role="alert"
					className="animate-rise text-sm text-destructive"
					data-testid="gen-error"
				>
					{t(`errors.${aiProblem}`, {
						max: aiProblem === "user_limit" ? MAX_AI_USES : MAX_PROMPT_LENGTH,
					})}
				</p>
			) : null}
			{aiProblem === "guest_limit" ? (
				<Button
					type="button"
					variant="outline"
					onClick={() =>
						authClient.signIn.social({
							provider: "google",
							callbackURL: `/${locale}`,
						})
					}
					data-testid="gen-signin"
				>
					{tHeader("signIn")}
				</Button>
			) : null}
			{usesLeft !== null && aiProblem !== "user_limit" ? (
				<p
					className="text-xs text-muted-foreground tabular-nums"
					data-testid="ai-uses-left"
				>
					{aiUsedUp
						? t("errors.user_limit", { max: MAX_AI_USES })
						: t("aiUsesLeft", { left: usesLeft, max: MAX_AI_USES })}
				</p>
			) : null}
		</>
	);

	function goTo(s: Step) {
		if (s === "preview" && !canPreview) return;
		setStep(s);
		window.scrollTo({ top: 0, behavior: "instant" });
	}

	return (
		<div className="mx-auto flex w-full max-w-2xl flex-1 flex-col px-4 py-8">
			{step === "create" ? (
				<section className="flex flex-1 flex-col items-center justify-center text-center">
					<h1
						className="animate-rise max-w-3xl text-[2.25rem] font-semibold tracking-[-0.03em] text-balance text-foreground sm:text-[3.25rem] sm:leading-[1.02]"
						style={{ animationDelay: "0ms" }}
					>
						{t.rich("heroTitle", {
							accent: (c) => <span className="text-primary">{c}</span>,
						})}
					</h1>
					<p
						className="animate-rise mt-4 max-w-xl text-[1.0625rem] leading-relaxed text-muted-foreground"
						style={{ animationDelay: "70ms" }}
					>
						{t.rich("heroTagline", {
							survey: chip,
							signup: chip,
							quiz: chip,
							feedback: chip,
						})}
					</p>

					{/* Prompt box — the centerpiece. Borderless textarea inside a single
					    framed surface with a circular cobalt send. */}
					<div
						className="animate-rise mt-7 w-full max-w-2xl rounded-lg border border-border bg-card text-start transition-colors duration-200 focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/20"
						style={{ animationDelay: "150ms" }}
					>
						<textarea
							aria-label={t("ideaLabel")}
							className="w-full resize-none bg-transparent px-5 pt-5 pb-2 text-base text-foreground outline-none placeholder:text-muted-foreground/80"
							rows={3}
							placeholder={t("ideaPlaceholder")}
							maxLength={MAX_PROMPT_LENGTH}
							value={idea}
							onChange={(e) => setIdea(e.target.value)}
							onKeyDown={(e) => {
								if (
									(e.metaKey || e.ctrlKey) &&
									e.key === "Enter" &&
									!aiUsedUp
								) {
									onGenerate();
								}
							}}
						/>
						<div className="flex items-center justify-between gap-3 px-4 pt-1 pb-4">
							<span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
								<Sparkles className="size-3.5" />
								{t("inputHint")}
							</span>
							<Button
								type="button"
								size="icon"
								className="size-10 rounded-full"
								onClick={onGenerate}
								disabled={generating || aiUsedUp || !idea.trim()}
								aria-label={t("generate")}
								data-testid="generate"
							>
								{generating ? (
									<Loader2 className="size-4 animate-spin" />
								) : (
									<ArrowUp className="size-4" />
								)}
							</Button>
						</div>
					</div>

					<div className="mt-3.5 flex flex-col items-center gap-3 empty:hidden">
						{aiNotice}
					</div>

					<div
						className="animate-rise mt-6 flex flex-wrap items-center justify-center gap-2"
						style={{ animationDelay: "230ms" }}
					>
						<span className="inline-flex items-center gap-1 text-sm text-muted-foreground">
							{t("examplesLabel")}
							<ArrowRight className="size-3.5 rtl:rotate-180" />
						</span>
						{examples.map((ex) => (
							<button
								key={ex}
								type="button"
								onClick={() => setIdea(ex)}
								className="cursor-pointer rounded-full border border-border bg-card px-3.5 py-1.5 text-xs text-muted-foreground transition-colors duration-200 hover:border-foreground/25 hover:bg-secondary hover:text-foreground active:translate-y-px"
							>
								{ex}
							</button>
						))}
					</div>

					<button
						type="button"
						onClick={() => goTo("edit")}
						className="animate-rise mt-5 cursor-pointer text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"
						style={{ animationDelay: "290ms" }}
					>
						{t("buildManually")}
					</button>

					<p
						className="animate-rise mt-5 text-xs text-muted-foreground"
						style={{ animationDelay: "340ms" }}
					>
						{t("noAccountHint")}
					</p>
				</section>
			) : null}

			{step === "edit" ? (
				// Nothing can be edited while the AI works on the form, or its reply
				// would overwrite the edit.
				<section
					className="animate-rise flex flex-col gap-4"
					inert={generating}
					aria-busy={generating}
				>
					<div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-5">
						<input
							aria-label={t("titleLabel")}
							className="field-input w-full px-3.5 py-2.5 text-lg font-semibold"
							value={form.title}
							placeholder={t("titlePlaceholder")}
							onChange={(e) => edit((f) => ({ ...f, title: e.target.value }))}
						/>
						<textarea
							aria-label={t("descriptionLabel")}
							className={`${controlClass} w-full resize-none`}
							rows={2}
							value={form.description}
							placeholder={t("descriptionPlaceholder")}
							onChange={(e) =>
								edit((f) => ({ ...f, description: e.target.value }))
							}
						/>
					</div>

					<div className="flex flex-col gap-2.5">
						<AiEdit
							pending={generating}
							disabled={aiUsedUp || questionCount === 0}
							summary={undo?.summary}
							onApply={onAiEdit}
							onUndo={onUndo}
						/>
						<div className="flex flex-wrap items-center gap-3 px-1 empty:hidden">
							{aiNotice}
						</div>
					</div>

					<div className="flex items-center justify-between px-1 pt-1">
						<p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
							{t("questions")}
						</p>
						<span className="text-xs tabular-nums text-muted-foreground">
							{questionCount} / {MAX_QUESTIONS}
						</span>
					</div>

					<div className="flex flex-col gap-3" data-testid="field-list">
						{items.map((item, i) => {
							const actions = {
								isFirst: i === 0,
								isLast: i === items.length - 1,
								onRemove: () => removeItem(item.id),
								onMoveUp: () => moveItem(item.id, -1),
								onMoveDown: () => moveItem(item.id, 1),
							};
							return isQuestion(item) ? (
								<FieldEditor
									key={item.id}
									{...actions}
									field={item}
									onChange={(patch) => updateItem(item.id, patch)}
									onChangeType={(type) => changeType(item, type)}
									onAddBelow={
										isFull ? undefined : () => addItem(defaultField(), item.id)
									}
								/>
							) : (
								<SectionEditor
									key={item.id}
									{...actions}
									section={item}
									onChange={(label) => updateItem(item.id, { label })}
								/>
							);
						})}
					</div>

					<div className="flex flex-col gap-2 sm:flex-row">
						<Button
							type="button"
							variant="outline"
							onClick={() => addItem(defaultField())}
							disabled={isFull}
							className="h-11 flex-1 gap-2 border-dashed text-muted-foreground hover:text-foreground"
						>
							<Plus className="size-4" />
							{t("addQuestion")}
						</Button>
						<Button
							type="button"
							variant="outline"
							onClick={() =>
								addItem({ id: newFieldId(), type: "section", label: "" })
							}
							disabled={!hasRoom}
							className="h-11 flex-1 gap-2 border-dashed text-muted-foreground hover:text-foreground"
						>
							<Heading className="size-4" />
							{t("addSection")}
						</Button>
					</div>

					<div
						className={`mt-2 flex items-center gap-3 ${
							isEditing ? "justify-end" : "justify-between"
						}`}
					>
						{!isEditing ? (
							<Button
								type="button"
								variant="ghost"
								onClick={() => goTo("create")}
								className="gap-2"
							>
								<ArrowLeft className="size-4 rtl:rotate-180" />
								{t("back")}
							</Button>
						) : null}
						<Button
							type="button"
							onClick={() => goTo("preview")}
							disabled={!canPreview}
							className="h-11 gap-2 px-5 text-[0.95rem]"
							data-testid="to-preview"
						>
							{t("continueToPreview")}
							<ArrowRight className="size-4 rtl:rotate-180" />
						</Button>
					</div>
				</section>
			) : null}

			{step === "preview" ? (
				<section className="animate-rise flex flex-col gap-5">
					<LivePreview form={form} />
					<div className="flex flex-col gap-2">
						<div className="flex items-center justify-between gap-3">
							<Button
								type="button"
								variant="ghost"
								onClick={() => goTo("edit")}
								// An edit made now would not be in the form being saved.
								disabled={saving}
								className="gap-2"
							>
								<ArrowLeft className="size-4 rtl:rotate-180" />
								{t("backToEdit")}
							</Button>
							<Button
								type="button"
								onClick={() => onSave()}
								disabled={saving}
								className="h-11 gap-2 px-6 text-[0.95rem]"
								data-testid="save-form"
							>
								{saving ? <Loader2 className="size-4 animate-spin" /> : null}
								{saving
									? t("saving")
									: isEditing
										? t("saveChanges")
										: signedIn
											? t("save")
											: t("saveSignIn")}
							</Button>
						</div>
						{!signedIn && !isEditing ? (
							<p className="text-end text-xs text-muted-foreground">
								{t("saveHint")}
							</p>
						) : null}
						{saveProblem ? (
							<p
								role="alert"
								className="text-end text-sm text-destructive"
								data-testid="save-error"
							>
								{tSave(saveProblem, { max: MAX_QUESTIONS })}
							</p>
						) : null}
						{saveProblem === "conflict" ? (
							<Button
								type="button"
								variant="outline"
								className="self-end"
								disabled={saving}
								onClick={() => onSave(true)}
							>
								{t("saveAnyway")}
							</Button>
						) : null}
					</div>
				</section>
			) : null}
		</div>
	);
}
