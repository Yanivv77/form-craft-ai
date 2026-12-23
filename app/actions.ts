"use server";

import { createHash } from "node:crypto";
import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { toLocale } from "@/i18n/locales";
import { toFormDefinition, type FormAnswers, type FormDefinition } from "@/lib/form-definition";
import { formSettings, type FormSettings } from "@/lib/form-settings";
import type { SaveResult, SubmitResult } from "@/lib/forms";
import { generateForm, reviseForm } from "@/lib/generate-form";
import { MAX_DESCRIPTION_LENGTH, MAX_FORMS } from "@/lib/limits";
import { forms, getUserEmail, requireAccountId, requireOwner } from "@/lib/server";

export type CreateFormError = "empty" | "limit" | "noAiUses" | "failed";
export type ChangeFormError = "empty" | "noAiUses" | "changedElsewhere" | "failed";

const toPrompt = (text: string) => String(text).trim().slice(0, MAX_DESCRIPTION_LENGTH);

/** Runs an AI call as one of the account's uses. A call that throws costs nothing. */
async function spendAiUse<T>(accountId: string, call: () => Promise<T>): Promise<T | "noAiUses" | "failed"> {
  if (!(await forms().takeAiUse(accountId))) return "noAiUses";
  try {
    return await call();
  } catch (error) {
    console.error("AI call failed", error);
    await forms().returnAiUse(accountId);
    return "failed";
  }
}

export async function createForm(description: string): Promise<{ error: CreateFormError }> {
  const [owner, accountId] = await Promise.all([requireOwner(), requireAccountId()]);
  const prompt = toPrompt(description);
  if (!prompt) return { error: "empty" };
  // Checked before the form limit, whose message tells people to delete a form. Without uses that would not help.
  if ((await forms().aiUsesLeft(accountId)) === 0) return { error: "noAiUses" };
  if ((await forms().count(owner)) >= MAX_FORMS) return { error: "limit" };

  const id = await spendAiUse(accountId, async () => forms().create(owner, await generateForm(prompt)));
  if (typeof id === "string") return { error: id };
  revalidatePath("/dashboard", "layout");
  redirect(`/edit-form/${id}`);
}

/** `shown` is the form as the owner sees it. The change is refused when that is not what is stored. */
export async function changeForm(
  id: number,
  instruction: string,
  shown: FormDefinition,
): Promise<{ definition: FormDefinition } | { error: ChangeFormError }> {
  const [owner, accountId] = await Promise.all([requireOwner(), requireAccountId()]);
  const prompt = toPrompt(instruction);
  if (!prompt) return { error: "empty" };
  const base = toFormDefinition(shown);
  // Saving the form over itself checks both the owner and the version, before a use is spent.
  const before = await forms().saveDefinition(owner, Number(id), base, base);
  if (before !== "saved") return { error: before === "notFound" ? "failed" : before };

  const result = await spendAiUse(accountId, async () => {
    const definition = await reviseForm(base, prompt);
    return { definition, saved: await forms().saveDefinition(owner, Number(id), definition, base) };
  });
  if (typeof result === "string") return { error: result };
  if (result.saved === "saved") return { definition: result.definition };
  await forms().returnAiUse(accountId);
  return { error: result.saved === "notFound" ? "failed" : result.saved };
}

/** Saves an edit of `base`, the last version this editor knows is stored. */
export async function saveDefinition(id: number, definition: FormDefinition, base: FormDefinition): Promise<SaveResult> {
  return forms().saveDefinition(await requireOwner(), Number(id), toFormDefinition(definition), toFormDefinition(base), {
    mayBeRepeat: true,
  });
}

export async function saveSettings(id: number, settings: Partial<FormSettings>): Promise<boolean> {
  return forms().saveSettings(await requireOwner(), Number(id), formSettings.partial().parse(settings));
}

export async function deleteForm(id: number): Promise<boolean> {
  const deleted = await forms().remove(await requireOwner(), Number(id));
  revalidatePath("/dashboard", "layout");
  return deleted;
}

export async function submitResponse(id: number, answers: FormAnswers): Promise<SubmitResult> {
  if (!(await forms().takeSubmission(Number(id), await visitorKey()))) return "tooMany";
  return forms().submit(Number(id), answers, await getUserEmail());
}

/**
 * Tells visitors apart without storing their address. Cloudflare sets this header itself, so a visitor cannot fake it.
 * It leaves what a visitor sends in `x-forwarded-for`, so that one cannot be trusted.
 */
async function visitorKey(): Promise<string> {
  const address = (await headers()).get("cf-connecting-ip") ?? "";
  return createHash("sha256").update(address).digest("hex");
}

export async function setLocale(locale: string): Promise<void> {
  (await cookies()).set("language", toLocale(locale), { maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
}
