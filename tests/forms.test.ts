import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as schema from "@/configs/schema";
import { toFormDefinition } from "@/lib/form-definition";
import { formStore } from "@/lib/forms";
import { MAX_SUBMISSIONS_PER_MINUTE } from "@/lib/limits";
import { createTables } from "./database";

const client = new PGlite();
const store = formStore(drizzle(client, { schema }));
const definition = toFormDefinition({
  formTitle: "Trip",
  formHeading: "Sign up",
  fields: [{ fieldName: "name", label: "Name", required: true }],
});

beforeAll(() => createTables(client));
beforeEach(() => client.exec('TRUNCATE "jsonForms", "userResponses", "usageCounts" RESTART IDENTITY CASCADE'));

it("saves a form and gives it back with default settings", async () => {
  const id = await store.create("dana@x.com", definition);
  expect(await store.getOwned("dana@x.com", id)).toEqual({
    id,
    definition,
    theme: "light",
    background: "",
    style: "none",
    enabledSignIn: false,
  });
});

it("changes only the settings it is given", async () => {
  const id = await store.create("dana@x.com", definition);
  await store.saveSettings("dana@x.com", id, { theme: "dracula" });
  await store.saveSettings("dana@x.com", id, { enabledSignIn: true });
  expect(await store.getPublic(id)).toMatchObject({ theme: "dracula", enabledSignIn: true, style: "none" });
});

it("refuses an edit of a version that is no longer stored", async () => {
  const titled = (formTitle: string) => ({ ...definition, formTitle });
  const id = await store.create("dana@x.com", definition);

  expect(await store.saveDefinition("dana@x.com", id, titled("First tab"), definition)).toBe("saved");
  expect(await store.saveDefinition("dana@x.com", id, titled("Second tab"), definition)).toBe("changedElsewhere");
  expect((await store.getPublic(id))?.definition.formTitle).toBe("First tab");
  // Only a client that may be repeating itself is told that an outdated save worked.
  expect(await store.saveDefinition("dana@x.com", id, titled("First tab"), definition)).toBe("changedElsewhere");
  expect(await store.saveDefinition("dana@x.com", id, titled("First tab"), definition, { mayBeRepeat: true })).toBe("saved");
});

it("saves an edit of a form that the old version wrote", async () => {
  const id = await store.create("dana@x.com", definition);
  const raw = JSON.stringify({ fields: [{ label: "Mail", type: "email", required: "true", extra: 1 }], formTitle: "Old" });
  await client.query(`UPDATE "jsonForms" SET "jsonform" = $1`, [raw]);

  const base = (await store.getOwned("dana@x.com", id))!.definition;
  expect(await store.saveDefinition("dana@x.com", id, { ...base, formTitle: "New" }, base)).toBe("saved");
  expect((await store.getPublic(id))?.definition).toEqual({ ...base, formTitle: "New" });
});

describe("another user", () => {
  it("cannot read, change or delete a form or its responses", async () => {
    const id = await store.create("dana@x.com", definition);
    await store.submit(id, { name: "Guest" });
    const eve = "eve@x.com";

    expect(await store.list(eve)).toEqual([]);
    expect(await store.count(eve)).toBe(0);
    expect(await store.getOwned(eve, id)).toBeUndefined();
    expect(await store.listResponses(eve, id)).toEqual([]);
    expect(await store.pageOfResponses(eve, id, 1)).toEqual({ responses: [], total: 0 });
    expect(await store.saveDefinition(eve, id, toFormDefinition({}), definition)).toBe("notFound");
    expect(await store.saveSettings(eve, id, { theme: "dark" })).toBe(false);
    expect(await store.remove(eve, id)).toBe(false);

    expect(await store.getOwned("dana@x.com", id)).toMatchObject({ definition, theme: "light" });
    expect(await store.listResponses("dana@x.com", id)).toMatchObject([{ answers: { name: "Guest" } }]);
  });
});

it("deletes a form together with its responses and leaves other forms alone", async () => {
  const [doomed, kept] = [await store.create("dana@x.com", definition), await store.create("dana@x.com", definition)];
  await store.submit(doomed, { name: "A" });
  await store.submit(kept, { name: "B" });

  expect(await store.remove("dana@x.com", doomed)).toBe(true);
  expect(await store.list("dana@x.com")).toMatchObject([{ id: kept, responseCount: 1 }]);
  expect((await client.query('SELECT * FROM "userResponses"')).rows).toHaveLength(1);
});

describe("submit", () => {
  it("stores the answers and counts them", async () => {
    const id = await store.create("dana@x.com", definition);
    expect(await store.submit(id, { name: "Guest", extra: "dropped" })).toBe("saved");
    expect(await store.listResponses("dana@x.com", id)).toMatchObject([{ answers: { name: "Guest" } }]);
    expect(await store.list("dana@x.com")).toMatchObject([{ responseCount: 1 }]);
  });

  it("refuses a missing form, missing answers, and guests when sign-in is required", async () => {
    const id = await store.create("dana@x.com", definition);
    expect(await store.submit(999, { name: "Guest" })).toBe("notFound");
    expect(await store.submit(id, {})).toBe("missingAnswers");

    await store.saveSettings("dana@x.com", id, { enabledSignIn: true });
    expect(await store.submit(id, { name: "Guest" })).toBe("signInRequired");
    expect(await store.listResponses("dana@x.com", id)).toEqual([]);
    expect(await store.submit(id, { name: "Guest" }, "guest@x.com")).toBe("saved");
  });
});

describe("reading responses", () => {
  it("gives the date and who answered, and knows a guest from a signed-in respondent", async () => {
    const id = await store.create("dana@x.com", definition);
    await store.submit(id, { name: "A" });
    await store.submit(id, { name: "B" }, "bo@x.com");
    await client.exec(`UPDATE "userResponses" SET "createdAt" = '05/11/2026'`);

    const [guest, signedIn] = await store.listResponses("dana@x.com", id);
    expect(guest).toEqual({ id: guest.id, answers: { name: "A" }, date: "2026-11-05", respondent: undefined });
    expect(signedIn).toMatchObject({ respondent: "bo@x.com" });
  });

  it("pages through them, newest first", async () => {
    const id = await store.create("dana@x.com", definition);
    await client.query(
      `INSERT INTO "userResponses" ("jsonResponse", "createdAt", "formRef")
       SELECT json_build_object('name', n), '01/01/2026', $1 FROM generate_series(1, 53) n`,
      [id],
    );
    const names = async (page: number) =>
      (await store.pageOfResponses("dana@x.com", id, page)).responses.map(({ answers }) => answers.name);

    expect((await store.pageOfResponses("dana@x.com", id, 1)).total).toBe(53);
    expect(await names(1)).toHaveLength(50);
    expect((await names(1))[0]).toBe(53);
    expect(await names(2)).toEqual([3, 2, 1]);
  });
});

describe("limits", () => {
  it("allows ten AI uses per account, even when they arrive together, and gives failed ones back", async () => {
    const taken = await Promise.all(Array.from({ length: 13 }, () => store.takeAiUse("user_dana")));
    expect(taken.filter(Boolean)).toHaveLength(10);
    expect(await store.aiUsesLeft("user_dana")).toBe(0);
    expect(await store.aiUsesLeft("user_eve")).toBe(10);

    await store.returnAiUse("user_dana");
    expect(await store.aiUsesLeft("user_dana")).toBe(1);
    expect(await store.takeAiUse("user_dana")).toBe(true);
    expect(await store.takeAiUse("user_dana")).toBe(false);
  });

  it("limits a visitor's submissions per form, then lets them in again after a minute", async () => {
    for (let n = 0; n < MAX_SUBMISSIONS_PER_MINUTE; n++) expect(await store.takeSubmission(1, "visitor")).toBe(true);
    expect(await store.takeSubmission(1, "visitor")).toBe(false);
    expect(await store.takeSubmission(1, "someone else")).toBe(true);
    expect(await store.takeSubmission(2, "visitor")).toBe(true);

    await client.exec(`UPDATE "usageCounts" SET "resetsAt" = now() - interval '1 second'`);
    expect(await store.takeSubmission(1, "visitor")).toBe(true);
  });
});
