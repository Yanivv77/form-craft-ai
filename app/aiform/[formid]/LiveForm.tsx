"use client";

import { SignInButton, useUser } from "@clerk/nextjs";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore, useTransition, type FormEvent } from "react";
import { flushSync } from "react-dom";
import { toast } from "sonner";
import FormUi, { fieldBoxId, sectionHeadingId, sheetProps } from "@/app/_components/FormUi";
import { submitResponse } from "@/app/actions";
import { keepAnswers, toSections, type FormAnswers, type FormField } from "@/lib/form-definition";
import type { SavedForm } from "@/lib/forms";
import { clearDraft, hasDraft, onlyFilled, readDraft, writeDraft, type Draft } from "./draft";

type Problem = "required" | "invalid";
type Problems = Record<string, Problem>;

function collectAnswers({ definition }: SavedForm, element: HTMLFormElement): FormAnswers {
  const data = new FormData(element);
  return Object.fromEntries(
    definition.fields.map(({ fieldName, fieldType }) => [
      fieldName,
      fieldType === "checkbox" ? data.getAll(fieldName).map(String) : String(data.get(fieldName) ?? ""),
    ]),
  );
}

function findProblems(form: SavedForm, fields: FormField[], element: HTMLFormElement): Problems {
  const answers = keepAnswers(form.definition, collectAnswers(form, element));
  const problems: Problems = {};
  for (const { fieldName, required } of fields) {
    const input = element.elements.namedItem(fieldName);
    if (input instanceof HTMLInputElement && (input.validity.badInput || input.validity.typeMismatch)) {
      problems[fieldName] = "invalid";
    } else if (required && !Object.hasOwn(answers, fieldName)) {
      problems[fieldName] = "required";
    }
  }
  return problems;
}

function focusField(fieldName: string) {
  const box = document.getElementById(fieldBoxId(fieldName));
  box?.querySelector<HTMLElement>("button, textarea, input:not([aria-hidden])")?.focus({ preventScroll: true });
}

/** Runs while the server's version of the form is still on the page, so anything typed into it wins over the draft. */
function restoreDraft(form: SavedForm): Draft {
  const { answers, step } = readDraft(form);
  const element = document.querySelector<HTMLFormElement>("form[data-theme]");
  return { answers: { ...answers, ...(element && onlyFilled(collectAnswers(form, element))) }, step };
}

const subscribeToNothing = () => () => {};

export default function LiveForm({ form }: { form: SavedForm }) {
  // The server cannot see the draft, so the form starts empty and a draft replaces it right after it loads.
  // Without a draft it stays as it is, because someone may have started typing before then.
  const loaded = useSyncExternalStore(subscribeToNothing, () => true, () => false);
  const [hadDraft] = useState(() => typeof window !== "undefined" && hasDraft(form.id));
  const restore = loaded && hadDraft;
  const [sent, setSent] = useState(false);

  if (sent) return <ThankYou form={form} onAgain={() => setSent(false)} />;
  return <Steps key={String(restore)} form={form} restore={restore} onSent={() => setSent(true)} />;
}

function Steps({ form, restore, onSent }: { form: SavedForm; restore: boolean; onSent: () => void }) {
  const t = useTranslations("liveForm");
  const { user, isSignedIn } = useUser();
  const [pending, startTransition] = useTransition();
  const [draft] = useState(() => (restore ? restoreDraft(form) : { answers: {}, step: 0 }));
  const [step, setStep] = useState(draft.step);
  const [problems, setProblems] = useState<Problems>({});

  const sections = toSections(form.definition.fields);
  const isLast = step >= sections.length - 1;

  const goTo = (next: number, element: HTMLFormElement) => {
    flushSync(() => setStep(next));
    writeDraft(form.id, { answers: collectAnswers(form, element), step: next });
    element.scrollIntoView({ block: "start" });
    const heading = document.getElementById(sectionHeadingId(sections[next]));
    if (heading) heading.focus({ preventScroll: true });
    else focusField(sections[next].fields[0].fieldName);
  };

  const showProblems = (found: Problems) => {
    const [first] = Object.keys(found);
    flushSync(() => {
      setProblems(found);
      setStep(sections.findIndex(({ fields }) => fields.some(({ fieldName }) => fieldName === first)));
    });
    document.getElementById(fieldBoxId(first))?.scrollIntoView({ block: "center" });
    focusField(first);
  };

  const onChange = (event: FormEvent<HTMLFormElement>) => {
    const element = event.currentTarget;
    writeDraft(form.id, { answers: collectAnswers(form, element), step });
    const marked = form.definition.fields.filter(({ fieldName }) => Object.hasOwn(problems, fieldName));
    if (marked.length > 0) setProblems(findProblems(form, marked, element));
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const element = event.currentTarget;
    const found = findProblems(form, isLast ? form.definition.fields : sections[step].fields, element);
    if (Object.keys(found).length > 0) return showProblems(found);
    setProblems({});
    if (!isLast) return goTo(step + 1, element);

    const answers = collectAnswers(form, element);
    startTransition(async () => {
      try {
        const result = await submitResponse(form.id, answers);
        if (result !== "saved") {
          toast.error(t(result));
          return;
        }
        clearDraft(form.id);
        onSent();
      } catch {
        toast.error(t("failed"));
      }
    });
  };

  const email = user?.primaryEmailAddress?.emailAddress;

  return (
    <FormUi
      definition={form.definition}
      theme={form.theme}
      style={form.style}
      onSubmit={onSubmit}
      onChange={onChange}
      noValidate
      answers={draft.answers}
      problems={Object.fromEntries(Object.entries(problems).map(([name, problem]) => [name, t(problem)]))}
      step={step}
      progress={
        sections.length > 1 && (
          <div className="mt-6">
            <p className="text-sm tabular-nums opacity-80">{t("step", { step: step + 1, total: sections.length })}</p>
            <div aria-hidden="true" className="mt-2 flex gap-1.5">
              {sections.map((section, index) => (
                <span
                  key={sectionHeadingId(section)}
                  className={`h-1 flex-1 rounded-full ${index <= step ? "bg-[oklch(var(--p))]" : "bg-base-content/15"}`}
                />
              ))}
            </div>
          </div>
        )
      }
      footer={
        <>
          {isLast && email && <p className="mb-4 text-pretty text-sm opacity-80">{t("emailShared", { email })}</p>}
          <div className="flex flex-wrap gap-3">
            {step > 0 && (
              <button type="button" className="btn btn-ghost" disabled={pending} onClick={(event) => goTo(step - 1, event.currentTarget.form!)}>
                {t("back")}
              </button>
            )}
            {isLast && form.enabledSignIn && !isSignedIn ? (
              <SignInButton mode="modal">
                <button type="button" className="btn btn-primary">{t("signInFirst")}</button>
              </SignInButton>
            ) : (
              <button className="btn btn-primary" disabled={pending}>{t(isLast ? "submit" : "next")}</button>
            )}
          </div>
        </>
      }
    />
  );
}

// The button that had the focus is gone, so screen readers continue from the message.
const focusOnMount = (heading: HTMLElement | null) => heading?.focus();

function ThankYou({ form, onAgain }: { form: SavedForm; onAgain: () => void }) {
  const t = useTranslations("liveForm");
  const { className, ...sheet } = sheetProps(form.theme, form.style);

  return (
    <div {...sheet} className={`${className} py-12 text-center sm:py-16`}>
      <Check aria-hidden="true" className="mx-auto size-12 rounded-full bg-[oklch(var(--p))] p-3 text-[oklch(var(--pc))]" />
      <h2 ref={focusOnMount} tabIndex={-1} className="mt-5 text-2xl font-medium outline-none">
        {t("thanksTitle")}
      </h2>
      <p className="mt-2 opacity-80">{t("thanks")}</p>
      <p dir="auto" className="mt-1 text-balance text-sm opacity-70">{form.definition.formTitle}</p>
      <button type="button" className="btn btn-ghost mt-8" onClick={onAgain}>{t("again")}</button>
    </div>
  );
}
