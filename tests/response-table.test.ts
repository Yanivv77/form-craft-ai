import { expect, it } from "vitest";
import { toFormDefinition } from "@/lib/form-definition";
import { toResponseTable } from "@/lib/response-table";

const form = toFormDefinition({
  fields: [
    { fieldName: "name", label: "Full name" },
    { fieldName: "days", fieldType: "checkbox", label: "Days", options: ["Mon", "Tue"] },
  ],
});

it("lays responses out under the field labels, including ones saved by the old version", () => {
  const table = toResponseTable(
    form,
    [
      { id: 1, date: "2026-12-22", respondent: "dana@x.com", answers: { name: "Dana", days: ["Mon", "Tue"] } },
      { id: 2, date: "2026-12-23", answers: { days: [{ label: "Mon" }], deletedField: "still here" } },
    ],
    { date: "Date", respondent: "From" },
  );
  expect(table).toEqual([
    ["Date", "From", "Full name", "Days", "deletedField"],
    ["2026-12-22", "dana@x.com", "Dana", "Mon, Tue", ""],
    ["2026-12-23", "", "", "Mon", "still here"],
  ]);
});

it("finds checkbox answers that the old version saved under the question's label", () => {
  const legacy = { id: 1, date: "2024-06-05", answers: { name: "Dana", Days: [{ label: "Tue" }] } };
  expect(toResponseTable(form, [legacy], { date: "Date", respondent: "From" })).toEqual([
    ["Date", "From", "Full name", "Days"],
    ["2024-06-05", "", "Dana", "Tue"],
  ]);
});

it("does not mistake the answer to a deleted question for a checkbox with that label", () => {
  const checkbox = toFormDefinition({ fields: [{ fieldName: "q_1", fieldType: "checkbox", label: "notes" }] });
  const old = { id: 1, date: "2026-01-01", answers: { notes: "Allergic to nuts" } };
  expect(toResponseTable(checkbox, [old], { date: "Date", respondent: "From" })).toEqual([
    ["Date", "From", "notes", "notes"],
    ["2026-01-01", "", "", "Allergic to nuts"],
  ]);
});
