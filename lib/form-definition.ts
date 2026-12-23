import { z } from "zod";

export const FIELD_TYPES = [
  "text", "email", "number", "tel", "url", "date", "time", "textarea",
  "select", "radio", "checkbox",
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export type FormField = {
  fieldName: string;
  fieldType: FieldType;
  label: string;
  placeholder: string;
  required: boolean;
  options: string[];
  /** The heading this field sits under. Empty in short forms and in rows saved before sections. */
  section: string;
};

export type FormDefinition = {
  formTitle: string;
  formHeading: string;
  fields: FormField[];
};

export type FormAnswers = Record<string, string | string[]>;

const text = z.union([z.string(), z.number()]).transform(String).catch("");

const option = z.union([
  z.string(),
  z.number().transform(String),
  z
    .object({ label: z.coerce.string().optional(), value: z.coerce.string().optional() })
    .transform((o) => o.label ?? o.value ?? ""),
]);

const TYPE_ALIASES: Record<string, FieldType> = {
  dropdown: "select",
  phone: "tel",
  checkboxes: "checkbox",
};

function toFieldType(raw: string): FieldType | undefined {
  const type = raw.toLowerCase();
  return own(TYPE_ALIASES, type) ?? FIELD_TYPES.find((known) => known === type);
}

/** Whether the answer is picked from options instead of typed. */
export const isChoice = (type: FieldType) => type === "select" || type === "radio" || type === "checkbox";

const PASSWORD_REQUESTS = [
  /^(please )?((re-?enter|enter|type|write|provide|give us|choose|create|set|confirm|repeat|what is|what's) )?((your|the|a|new|current|old|account|login|email|wi-?fi|portal|admin|user) )*pass(word|code|phrase)( (here|below|again|confirmation))?$/,
  /^((נא|אנא) )?((להזין|הזינו|הזן|הזיני|להקליד|הקלידו|הקלד|הקלידי|כתבו|בחרו|בחר|אמתו|אימות|מה|מהי) )?(את )?ה?סיסמ(ה|א|תך|תכם)( (שלך|שלכם|חדשה|החדשה|נוכחית|הנוכחית|לחשבון|שוב|כאן))*$/,
];

/**
 * Whether a typed question asks for a password and nothing else. Parsing drops such questions without a word,
 * so this matches whole labels only: "What makes a strong password?" is a fair question.
 */
export function asksForPassword(label: string, type: FieldType): boolean {
  if (isChoice(type)) return false;
  const words = label
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/\([^)]*\)/g, " ")
    .replace(/[\s:*?.!]+/g, " ")
    .trim();
  return PASSWORD_REQUESTS.some((request) => request.test(words));
}

const storedField = z
  .object({
    fieldName: text,
    fieldType: text,
    type: text,
    label: text,
    placeholder: text,
    required: z.unknown().optional(),
    options: z.array(option).catch([]),
    section: text,
  })
  .transform((f): FormField | null => {
    const label = f.label || f.fieldName;
    // Rows written before the typed editor keep the HTML input type in `type`.
    const fieldType = [f.fieldType, f.type].map(toFieldType).find((type) => type && type !== "text") || "text";
    // Answers are stored as plain text, so a form must not ask for a password. Older forms still do.
    if ([f.fieldType, f.type].some((type) => type.toLowerCase() === "password")) return null;
    if (asksForPassword(label, fieldType)) return null;
    return {
      fieldName: f.fieldName || f.label,
      fieldType,
      label,
      placeholder: f.placeholder,
      required: f.required === true || f.required === "true",
      options: [...new Set(f.options.map((o) => o.trim()).filter(Boolean))],
      section: f.section.trim(),
    };
  });

const storedForm = z.object({
  formTitle: text,
  formHeading: text,
  // Field by field, so one unreadable field cannot take the rest of the form with it.
  fields: z
    .array(z.unknown())
    .catch([])
    .transform((fields) => fields.flatMap((field) => storedField.safeParse(field).data ?? [])),
});

const EMPTY_FORM: FormDefinition = { formTitle: "", formHeading: "", fields: [] };

export function parseFormDefinition(raw: string): FormDefinition {
  try {
    return toFormDefinition(JSON.parse(raw));
  } catch {
    return EMPTY_FORM;
  }
}

export function toFormDefinition(value: unknown): FormDefinition {
  const form = storedForm.safeParse(value).data;
  if (!form) return EMPTY_FORM;

  const seen = new Set<string>();
  const fields = form.fields
    .filter((field) => field.fieldName)
    .map((field) => {
      // A plain object cannot hold an answer under "__proto__".
      const name = field.fieldName === "__proto__" ? "proto" : field.fieldName;
      let fieldName = name;
      for (let n = 2; seen.has(fieldName); n++) fieldName = `${name}_${n}`;
      seen.add(fieldName);
      return { ...field, fieldName };
    });
  return { ...form, fields };
}

export type FormSection = { title: string; fields: FormField[] };

/** Splits the fields wherever the section changes, so the form keeps its stored order. */
export function toSections(fields: FormField[]): FormSection[] {
  const sections: FormSection[] = [];
  for (const field of fields) {
    const current = sections.at(-1);
    if (current?.title === field.section) current.fields.push(field);
    else sections.push({ title: field.section, fields: [field] });
  }
  return sections;
}

export const MAX_ANSWER_LENGTH = 5000;

/** Reads a record by a key that someone typed, such as "constructor", without finding inherited properties. */
export const own = <T,>(record: Record<string, T> | undefined, key: string): T | undefined =>
  record && Object.hasOwn(record, key) ? record[key] : undefined;

/** Keeps only non-empty answers to fields the form really has. */
export function keepAnswers(form: FormDefinition, submitted: unknown): FormAnswers {
  const input = z.record(z.string(), z.unknown()).catch({}).parse(submitted);
  return Object.fromEntries(
    form.fields
      .map((field) => [field.fieldName, readAnswer(field, own(input, field.fieldName))] as const)
      .filter(([, answer]) => answer.length > 0),
  );
}

/** The answers to store. Null means a required field was left empty. */
export function readAnswers(form: FormDefinition, submitted: unknown): FormAnswers | null {
  const answers = keepAnswers(form, submitted);
  return form.fields.every((field) => !field.required || Object.hasOwn(answers, field.fieldName)) ? answers : null;
}

function readAnswer(field: FormField, value: unknown): string | string[] {
  if (field.fieldType === "checkbox") {
    const allowed = checkboxOptions(field);
    return Array.isArray(value) ? allowed.filter((o) => value.includes(o)) : [];
  }
  if (typeof value !== "string") return "";
  if (field.fieldType === "select" || field.fieldType === "radio") {
    return field.options.includes(value) ? value : "";
  }
  return value.trim().slice(0, MAX_ANSWER_LENGTH);
}

/** A checkbox field without options is a single box labelled by the field itself. */
export const checkboxOptions = (field: FormField) =>
  field.options.length > 0 ? field.options : [field.label];
