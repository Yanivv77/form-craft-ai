import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import * as schema from "@/configs/schema";
import { toFormDefinition } from "@/lib/form-definition";
import { formStore } from "@/lib/forms";
import { MAX_AI_USES, MAX_FORMS } from "@/lib/limits";
import { createTables } from "./database";

const { store, gemini } = vi.hoisted(() => ({
  store: { current: undefined as unknown as ReturnType<typeof formStore> },
  gemini: { generateForm: vi.fn(), reviseForm: vi.fn() },
}));

vi.mock("@/lib/generate-form", () => gemini);
vi.mock("@/lib/server", () => ({
  get forms() {
    return store.current;
  },
  requireOwner: async () => OWNER,
  requireAccountId: async () => ACCOUNT,
  getUserEmail: async () => OWNER,
}));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect ${url}`);
  },
}));

const { changeForm, createForm } = await import("@/app/actions");

const OWNER = "dana@x.com";
const ACCOUNT = "user_dana";
const client = new PGlite();
const form = (formTitle: string) => toFormDefinition({ formTitle, fields: [{ fieldName: "name", label: "Name" }] });
const usesLeft = () => store.current.aiUsesLeft(ACCOUNT);
const storedTitle = async (id: number) => (await store.current.getPublic(id))?.definition.formTitle;

beforeAll(async () => {
  store.current = formStore(drizzle(client, { schema }));
  await createTables(client);
});
beforeEach(async () => {
  vi.resetAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => {});
  await client.exec('TRUNCATE "jsonForms", "userResponses", "usageCounts" RESTART IDENTITY CASCADE');
});

it("charges one use for a new form, and none when the AI fails", async () => {
  gemini.generateForm.mockResolvedValueOnce(form("Trip"));
  await expect(createForm("a trip")).rejects.toThrow("redirect /edit-form/1");
  expect(await usesLeft()).toBe(MAX_AI_USES - 1);

  gemini.generateForm.mockRejectedValueOnce(new Error("Gemini is down"));
  expect(await createForm("a trip")).toEqual({ error: "failed" });
  expect(await usesLeft()).toBe(MAX_AI_USES - 1);
});

it("does not tell an owner without AI uses to delete a form", async () => {
  for (let n = 0; n < MAX_FORMS; n++) await store.current.create(OWNER, form("Trip"));
  expect(await createForm("a trip")).toEqual({ error: "limit" });

  for (let n = 0; n < MAX_AI_USES; n++) await store.current.takeAiUse(ACCOUNT);
  expect(await createForm("a trip")).toEqual({ error: "noAiUses" });
  expect(gemini.generateForm).not.toHaveBeenCalled();
});

it("stores an AI change and charges for it", async () => {
  const id = await store.current.create(OWNER, form("Trip"));
  gemini.reviseForm.mockResolvedValueOnce(form("Long trip"));
  expect(await changeForm(id, "longer", form("Trip"))).toEqual({ definition: form("Long trip") });
  expect(await storedTitle(id)).toBe("Long trip");
  expect(await usesLeft()).toBe(MAX_AI_USES - 1);
});

it("keeps an edit that was saved while the AI was working, and gives the use back", async () => {
  const id = await store.current.create(OWNER, form("Trip"));
  gemini.reviseForm.mockImplementationOnce(async () => {
    await store.current.saveDefinition(OWNER, id, form("Edited in another tab"), form("Trip"));
    return form("Long trip");
  });
  expect(await changeForm(id, "longer", form("Trip"))).toEqual({ error: "changedElsewhere" });
  expect(await storedTitle(id)).toBe("Edited in another tab");
  expect(await usesLeft()).toBe(MAX_AI_USES);
});

it("charges once when two tabs ask for the same change and get the same form", async () => {
  const id = await store.current.create(OWNER, form("Trip"));
  let answer = () => {};
  gemini.reviseForm.mockImplementation(() => new Promise((resolve) => {
    const other = answer;
    answer = () => { other(); resolve(form("Long trip")); };
  }));
  const both = Promise.all([changeForm(id, "longer", form("Trip")), changeForm(id, "longer", form("Trip"))]);
  await vi.waitFor(() => expect(gemini.reviseForm).toHaveBeenCalledTimes(2));
  answer();
  expect(await both).toEqual(expect.arrayContaining([{ definition: form("Long trip") }, { error: "changedElsewhere" }]));
  expect(await usesLeft()).toBe(MAX_AI_USES - 1);
});

it("does not call the AI for an outdated, missing or someone else's form", async () => {
  const id = await store.current.create(OWNER, form("Trip"));
  const others = await store.current.create("eve@x.com", form("Trip"));
  expect(await changeForm(id, "longer", form("Old"))).toEqual({ error: "changedElsewhere" });
  expect(await changeForm(999, "longer", form("Trip"))).toEqual({ error: "failed" });
  expect(await changeForm(others, "longer", form("Trip"))).toEqual({ error: "failed" });
  expect(gemini.reviseForm).not.toHaveBeenCalled();
  expect(await usesLeft()).toBe(MAX_AI_USES);
});

it("gives the use back when changing a form fails", async () => {
  const id = await store.current.create(OWNER, form("Trip"));
  gemini.reviseForm.mockRejectedValueOnce(new Error("Gemini is down"));
  expect(await changeForm(id, "longer", form("Trip"))).toEqual({ error: "failed" });
  expect(await usesLeft()).toBe(MAX_AI_USES);
});
