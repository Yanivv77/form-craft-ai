import { and, count, desc, eq, getTableColumns, lte, sql, type SQL } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import type { FormSettings } from "./form-settings";
import { MAX_AI_USES, MAX_SUBMISSIONS_PER_MINUTE, RESPONSES_PER_PAGE } from "./limits";
import type { StoredResponse } from "./response-table";
import * as schema from "@/configs/schema";
import { JsonForms, usageCounts, userResponses } from "@/configs/schema";
import { parseFormDefinition, readAnswers, type FormDefinition } from "./form-definition";

type Db = PgDatabase<PgQueryResultHKT, typeof schema>;
type FormRow = typeof JsonForms.$inferSelect;

export type SubmitResult = "saved" | "missingAnswers" | "signInRequired" | "notFound" | "tooMany";

export type SaveResult = "saved" | "changedElsewhere" | "notFound";

export type SavedForm = FormSettings & { id: number; definition: FormDefinition };

function toSavedForm(row: FormRow): SavedForm {
  return {
    id: row.id,
    definition: parseFormDefinition(row.jsonform),
    theme: row.theme ?? "light",
    background: row.background ?? "",
    style: row.style ?? "none",
    enabledSignIn: row.enabledSignIn ?? false,
  };
}

const today = () => new Date().toLocaleDateString("en-GB");

/** What the `createdBy` column of a guest's response holds. The spelling is in the production rows. */
const GUEST = "anonymus";

function toResponse(row: Pick<typeof userResponses.$inferSelect, "id" | "jsonResponse" | "createdAt" | "createdBy">): StoredResponse {
  return {
    id: row.id,
    answers: JSON.parse(row.jsonResponse),
    date: row.createdAt.split("/").reverse().join("-"),
    respondent: row.createdBy && row.createdBy !== GUEST ? row.createdBy : undefined,
  };
}

const RESPONSE_COLUMNS = {
  id: userResponses.id,
  jsonResponse: userResponses.jsonResponse,
  createdAt: userResponses.createdAt,
  createdBy: userResponses.createdBy,
};

/** The account's Clerk id, not its email: an email can change, or move to another account. */
const aiKey = (accountId: string) => `ai:${accountId}`;

/** Both sides come from `toFormDefinition`, which always writes the keys in the same order. */
const sameDefinition = (a: FormDefinition, b: FormDefinition) => JSON.stringify(a) === JSON.stringify(b);

const ownedBy = (owner: string, id: number) =>
  and(eq(JsonForms.id, id), eq(JsonForms.createdBy, owner));

/** Every query that reads or changes a user's data takes the owner, so a caller cannot forget it. */
export function formStore(db: Db) {
  /** Counts one use and says whether it was allowed. One statement, so parallel calls cannot pass the limit. */
  async function take(key: string, max: number, resetsAt?: SQL): Promise<boolean> {
    const expired = sql`${usageCounts.resetsAt} <= now()`;
    const rows = await db
      .insert(usageCounts)
      .values({ key, used: 1, resetsAt })
      .onConflictDoUpdate({
        target: usageCounts.key,
        set: {
          used: sql`case when ${expired} then 1 else ${usageCounts.used} + 1 end`,
          resetsAt: sql`case when ${expired} then excluded."resetsAt" else ${usageCounts.resetsAt} end`,
        },
        setWhere: sql`${usageCounts.used} < ${max} or ${expired}`,
      })
      .returning({ used: usageCounts.used });
    return rows.length > 0;
  }

  return {
    async aiUsesLeft(accountId: string): Promise<number> {
      const [row] = await db.select().from(usageCounts).where(eq(usageCounts.key, aiKey(accountId)));
      return Math.max(0, MAX_AI_USES - (row?.used ?? 0));
    },

    async takeAiUse(accountId: string): Promise<boolean> {
      return take(aiKey(accountId), MAX_AI_USES);
    },

    /** Gives a use back after the AI failed. */
    async returnAiUse(accountId: string): Promise<void> {
      await db
        .update(usageCounts)
        .set({ used: sql`greatest(${usageCounts.used} - 1, 0)` })
        .where(eq(usageCounts.key, aiKey(accountId)));
    },

    async takeSubmission(id: number, visitor: string): Promise<boolean> {
      await db.delete(usageCounts).where(lte(usageCounts.resetsAt, sql`now()`));
      return take(`submit:${id}:${visitor}`, MAX_SUBMISSIONS_PER_MINUTE, sql`now() + interval '1 minute'`);
    },

    async list(owner: string): Promise<(SavedForm & { responseCount: number })[]> {
      const rows = await db
        .select({ ...getTableColumns(JsonForms), responseCount: count(userResponses.id) })
        .from(JsonForms)
        .leftJoin(userResponses, eq(userResponses.formRef, JsonForms.id))
        .where(eq(JsonForms.createdBy, owner))
        .groupBy(JsonForms.id)
        .orderBy(desc(JsonForms.id));
      return rows.map((row) => ({ ...toSavedForm(row), responseCount: row.responseCount }));
    },

    async count(owner: string): Promise<number> {
      return db.$count(JsonForms, eq(JsonForms.createdBy, owner));
    },

    async getOwned(owner: string, id: number): Promise<SavedForm | undefined> {
      const [row] = await db.select().from(JsonForms).where(ownedBy(owner, id));
      return row && toSavedForm(row);
    },

    async getPublic(id: number): Promise<SavedForm | undefined> {
      const [row] = await db.select().from(JsonForms).where(eq(JsonForms.id, id));
      return row && toSavedForm(row);
    },

    async create(owner: string, definition: FormDefinition): Promise<number> {
      const [row] = await db
        .insert(JsonForms)
        .values({ jsonform: JSON.stringify(definition), createdBy: owner, createdAt: today() })
        .returning({ id: JsonForms.id });
      return row.id;
    },

    /**
     * Saves an edit of `base`. Refuses when the stored form is no longer `base`, so two tabs cannot undo each other.
     * `mayBeRepeat` accepts a definition that is already stored, for a client that sends it again after losing the reply.
     */
    async saveDefinition(
      owner: string,
      id: number,
      definition: FormDefinition,
      base: FormDefinition,
      { mayBeRepeat = false } = {},
    ): Promise<SaveResult> {
      return db.transaction(async (tx) => {
        const [row] = await tx.select().from(JsonForms).where(ownedBy(owner, id)).for("update");
        if (!row) return "notFound";
        const stored = parseFormDefinition(row.jsonform);
        if (mayBeRepeat && sameDefinition(stored, definition)) return "saved";
        if (!sameDefinition(stored, base)) return "changedElsewhere";
        await tx.update(JsonForms).set({ jsonform: JSON.stringify(definition) }).where(eq(JsonForms.id, id));
        return "saved";
      });
    },

    async saveSettings(owner: string, id: number, settings: Partial<FormSettings>): Promise<boolean> {
      const rows = await db
        .update(JsonForms)
        .set(settings)
        .where(ownedBy(owner, id))
        .returning({ id: JsonForms.id });
      return rows.length > 0;
    },

    async remove(owner: string, id: number): Promise<boolean> {
      return db.transaction(async (tx) => {
        const [form] = await tx
          .select({ id: JsonForms.id })
          .from(JsonForms)
          .where(ownedBy(owner, id))
          .for("update");
        if (!form) return false;
        await tx.delete(userResponses).where(eq(userResponses.formRef, id));
        await tx.delete(JsonForms).where(eq(JsonForms.id, id));
        return true;
      });
    },

    async submit(id: number, submitted: unknown, respondent?: string): Promise<SubmitResult> {
      const [row] = await db.select().from(JsonForms).where(eq(JsonForms.id, id));
      if (!row) return "notFound";
      if (row.enabledSignIn && !respondent) return "signInRequired";

      const answers = readAnswers(parseFormDefinition(row.jsonform), submitted);
      if (!answers) return "missingAnswers";
      await db.insert(userResponses).values({
        jsonResponse: JSON.stringify(answers),
        createdBy: respondent,
        createdAt: today(),
        formRef: id,
      });
      return "saved";
    },

    /** Every response, oldest first. */
    async listResponses(owner: string, id: number): Promise<StoredResponse[]> {
      const rows = await db
        .select(RESPONSE_COLUMNS)
        .from(userResponses)
        .innerJoin(JsonForms, eq(userResponses.formRef, JsonForms.id))
        .where(ownedBy(owner, id))
        .orderBy(userResponses.id);
      return rows.map(toResponse);
    },

    /** One page of responses, newest first. Pages start at 1. */
    async pageOfResponses(owner: string, id: number, page: number): Promise<{ responses: StoredResponse[]; total: number }> {
      const [rows, [{ total }]] = await Promise.all([
        db
          .select(RESPONSE_COLUMNS)
          .from(userResponses)
          .innerJoin(JsonForms, eq(userResponses.formRef, JsonForms.id))
          .where(ownedBy(owner, id))
          .orderBy(desc(userResponses.id))
          .limit(RESPONSES_PER_PAGE)
          .offset((page - 1) * RESPONSES_PER_PAGE),
        db
          .select({ total: count() })
          .from(userResponses)
          .innerJoin(JsonForms, eq(userResponses.formRef, JsonForms.id))
          .where(ownedBy(owner, id)),
      ]);
      return { responses: rows.map(toResponse), total };
    },
  };
}
