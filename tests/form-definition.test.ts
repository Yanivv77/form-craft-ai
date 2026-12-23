import { describe, expect, it } from "vitest";
import { keepAnswers, parseFormDefinition, readAnswers, toFormDefinition, toSections } from "@/lib/form-definition";

const parse = (fields: unknown[]) =>
  parseFormDefinition(JSON.stringify({ formTitle: "T", formHeading: "H", fields })).fields;

describe("parseFormDefinition", () => {
  it("reads a form as the AI returns it", () => {
    const form = {
      formTitle: "Trip",
      formHeading: "Sign up",
      fields: [
        { fieldName: "size", fieldType: "select", label: "Size", placeholder: "Pick", required: true, options: ["S", "M"], section: "Kit" },
      ],
    };
    expect(parseFormDefinition(JSON.stringify(form))).toEqual(form);
  });

  it("reads options stored as objects, strings or numbers", () => {
    const [field] = parse([
      { fieldName: "a", fieldType: "radio", label: "A", options: [{ label: "One", value: "1" }, "Two", 3] },
    ]);
    expect(field.options).toEqual(["One", "Two", "3"]);
  });

  it("keeps the input type of forms saved by the old version", () => {
    const fields = parse([
      { fieldName: "a", fieldType: "text", type: "email", label: "A" },
      { fieldName: "b", type: "date", label: "B" },
      { fieldName: "c", fieldType: "dropdown", label: "C" },
      { fieldName: "d", fieldType: "hologram", label: "D" },
    ]);
    expect(fields.map((f) => f.fieldType)).toEqual(["email", "date", "select", "text"]);
  });

  it("fills in missing properties", () => {
    expect(parse([{ label: "Name" }])).toEqual([
      { fieldName: "Name", fieldType: "text", label: "Name", placeholder: "", required: false, options: [], section: "" },
    ]);
  });

  it("leaves out password questions, which older forms may still hold", () => {
    const fields = parse([{ fieldName: "a" }, { fieldName: "b", fieldType: "password" }, { fieldName: "c", type: "password" }, { fieldName: "d", fieldType: "input", type: "password" }]);
    expect(fields.map((f) => f.fieldName)).toEqual(["a"]);
  });

  it.each([
    "Password", "Password (required)", "Enter your password:", "Enter your password here", "Portal password *", "What is your password?",
    "Confirm password", "סיסמה", "הזינו את הסיסמה שלכם", "מה הסיסמה שלך?", "אימות סיסמה",
  ])("leaves out a text question that asks for a password: %s", (label) => {
    expect(parse([{ fieldName: "x", fieldType: "text", label }])).toEqual([]);
  });

  it.each([
    ["What makes a strong password?", "text"],
    ["Date you last changed your password", "date"],
    ["Which system needs a password reset", "text"],
    ["Password", "checkbox"],
    ["Passport number", "text"],
    ["מתי שיניתם סיסמה?", "text"],
    ["סיסמת הקמפיין", "text"],
    ["מה הסיסמה של הקמפיין?", "text"],
  ])("keeps a question that only mentions passwords: %s (%s)", (label, fieldType) => {
    expect(parse([{ fieldName: "x", fieldType, label }])).toHaveLength(1);
  });

  it("copes with names that JavaScript objects already use", () => {
    const fields = parse([{ fieldName: "a", fieldType: "input", type: "constructor" }, { fieldName: "__proto__", required: true }]);
    expect(fields.map((f) => f.fieldType)).toEqual(["text", "text"]);
    const form = { formTitle: "", formHeading: "", fields };
    expect(readAnswers(form, { [fields[1].fieldName]: "Bo" })).toEqual({ proto: "Bo" });
  });

  it("reads the input type when the old version wrote something else next to it", () => {
    expect(parse([{ fieldName: "a", fieldType: "input", type: "email" }])[0].fieldType).toBe("email");
  });

  it("skips a field it cannot read and keeps the others", () => {
    expect(parse([null, { fieldName: "kept" }, "junk"]).map((f) => f.fieldName)).toEqual(["kept"]);
  });

  it("gives fields with the same name distinct names, so no answer overwrites another", () => {
    const names = parse([{ fieldName: "x" }, { fieldName: "x" }, { fieldName: "x" }]).map((f) => f.fieldName);
    expect(new Set(names).size).toBe(3);
  });

  it.each(["", "not json", "null", "[]", '"text"'])("treats unreadable content %j as an empty form", (raw) => {
    expect(parseFormDefinition(raw).fields).toEqual([]);
  });
});

describe("toSections", () => {
  const split = (fields: unknown[]) =>
    toSections(parse(fields)).map(({ title, fields }) => [title, fields.map((f) => f.fieldName)]);

  it("groups neighbouring fields under their section and keeps the order", () => {
    expect(
      split([
        { fieldName: "a", section: "Company" },
        { fieldName: "b", section: " Company " },
        { fieldName: "c", section: "Payment" },
      ]),
    ).toEqual([["Company", ["a", "b"]], ["Payment", ["c"]]]);
  });

  it("puts a form saved before sections existed into one untitled group", () => {
    expect(split([{ fieldName: "a" }, { fieldName: "b" }])).toEqual([["", ["a", "b"]]]);
  });
});

describe("readAnswers", () => {
  const form = toFormDefinition({
    formTitle: "T",
    formHeading: "H",
    fields: [
      { fieldName: "name", fieldType: "text", label: "Name", required: true },
      { fieldName: "size", fieldType: "select", label: "Size", options: ["S", "M"] },
      { fieldName: "days", fieldType: "checkbox", label: "Days", options: ["Mon", "Tue"] },
      { fieldName: "agree", fieldType: "checkbox", label: "I agree" },
    ],
  });

  it("keeps valid answers", () => {
    expect(readAnswers(form, { name: " Dana ", size: "M", days: ["Tue"], agree: ["I agree"] })).toEqual({
      name: "Dana",
      size: "M",
      days: ["Tue"],
      agree: ["I agree"],
    });
  });

  it("drops unknown fields and options that are not in the form", () => {
    expect(readAnswers(form, { name: "Dana", size: "XXL", days: ["Fri"], admin: "yes" })).toEqual({ name: "Dana" });
  });

  it("keeps a half-filled draft, which is not ready to store", () => {
    expect(keepAnswers(form, { size: "M", days: [], admin: "yes" })).toEqual({ size: "M" });
    expect(readAnswers(form, { size: "M" })).toBeNull();
  });

  it("does not mistake an inherited property for an answer", () => {
    const odd = toFormDefinition({ fields: [{ fieldName: "constructor", required: true }] });
    expect(readAnswers(odd, {})).toBeNull();
    expect(readAnswers(odd, { constructor: "Bo" })).toEqual({ constructor: "Bo" });
  });

  it.each([{}, { name: "  " }, { name: 5 }, null, "x"])("rejects %j because the required name is missing", (input) => {
    expect(readAnswers(form, input)).toBeNull();
  });
});
