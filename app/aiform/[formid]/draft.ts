import { isChoice, keepAnswers, own, toSections, type FormAnswers } from "@/lib/form-definition";
import type { SavedForm } from "@/lib/forms";

export type Draft = { answers: FormAnswers; step: number };

const EMPTY: Draft = { answers: {}, step: 0 };
const key = (id: number) => `form-draft-${id}`;

/*
 * Drafts live in the tab's session storage: they survive a refresh and are gone once the tab closes,
 * so the next person on a shared computer does not see them. Storage can be blocked. The form then works without drafts.
 */
export const onlyFilled = (answers: Partial<FormAnswers>): FormAnswers =>
  Object.fromEntries(Object.entries(answers).flatMap(([name, answer]) => (answer?.length ? [[name, answer]] : [])));

export function hasDraft(id: number): boolean {
  try {
    return sessionStorage.getItem(key(id)) !== null;
  } catch {
    return false;
  }
}

export function readDraft({ id, definition }: SavedForm): Draft {
  try {
    const { answers, step } = JSON.parse(sessionStorage.getItem(key(id)) ?? "{}");
    const last = Math.max(0, toSections(definition.fields).length - 1);
    // The owner may have changed the form since, so only answers and sections it still has count.
    const picked = keepAnswers(definition, answers);
    const restored = definition.fields.map(({ fieldName, fieldType }) => {
      // Typed text comes back exactly as it was left. `keepAnswers` tidies it for storing.
      const typed = own<unknown>(answers, fieldName);
      return [fieldName, isChoice(fieldType) ? own(picked, fieldName) : typeof typed === "string" ? typed : undefined] as const;
    });
    return { answers: onlyFilled(Object.fromEntries(restored)), step: Number.isInteger(step) ? Math.min(Math.max(step, 0), last) : 0 };
  } catch {
    return EMPTY;
  }
}

export function writeDraft(id: number, draft: Draft) {
  try {
    sessionStorage.setItem(key(id), JSON.stringify(draft));
  } catch {}
}

export function clearDraft(id: number) {
  try {
    sessionStorage.removeItem(key(id));
  } catch {}
}
