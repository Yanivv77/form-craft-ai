import { boolean, index, integer, pgTable, serial, text, timestamp, varchar } from "drizzle-orm/pg-core";

export const JsonForms = pgTable(
  "jsonForms",
  {
    id: serial("id").primaryKey(),
    jsonform: text("jsonform").notNull(),
    theme: varchar("theme"),
    background: varchar("background"),
    style: varchar("style"),
    createdBy: varchar("createdBy").notNull(),
    createdAt: varchar("createdAt").notNull(),
    enabledSignIn: boolean("enabledSignIn").default(false),
  },
  (table) => [index("jsonForms_createdBy_idx").on(table.createdBy)],
);

export const userResponses = pgTable(
  "userResponses",
  {
    id: serial("id").primaryKey(),
    jsonResponse: text("jsonResponse").notNull(),
    createdBy: varchar("createdBy").default("anonymus"),
    createdAt: varchar("createdAt").notNull(),
    formRef: integer("formRef").references(() => JsonForms.id),
  },
  (table) => [index("userResponses_formRef_idx").on(table.formRef)],
);

/** How often a limited thing was done. A row with `resetsAt` starts over after that time. */
export const usageCounts = pgTable("usageCounts", {
  key: varchar("key").primaryKey(),
  used: integer("used").notNull(),
  resetsAt: timestamp("resetsAt", { withTimezone: true }),
});
