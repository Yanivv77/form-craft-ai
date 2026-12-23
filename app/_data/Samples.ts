import type { FieldType, FormDefinition, FormField } from "@/lib/form-definition";

type SampleField = { name: string; type: FieldType; required?: boolean };

/** What each sample form asks, by section. The wording lives in the `samples` translations. */
const SAMPLES = {
  vendor: {
    company: [
      { name: "legal_name", type: "text", required: true },
      { name: "registration", type: "text", required: true },
      { name: "country", type: "select" },
    ],
    contacts: [
      { name: "main_contact", type: "text", required: true },
      { name: "contact_phone", type: "tel" },
      { name: "billing_email", type: "email", required: true },
    ],
    payment: [
      { name: "iban", type: "text", required: true },
      { name: "currency", type: "select" },
      { name: "terms", type: "radio" },
    ],
    compliance: [
      { name: "certifications", type: "checkbox" },
      { name: "insurance", type: "date" },
      { name: "conduct", type: "checkbox", required: true },
    ],
  },
  conference: {
    attendee: [
      { name: "full_name", type: "text", required: true },
      { name: "work_email", type: "email", required: true },
      { name: "company", type: "text" },
      { name: "job_title", type: "text" },
    ],
    sessions: [
      { name: "ticket", type: "radio", required: true },
      { name: "days", type: "checkbox" },
      { name: "workshop", type: "select" },
    ],
    travel: [
      { name: "arrival", type: "date" },
      { name: "departure", type: "date" },
      { name: "diet", type: "checkbox" },
      { name: "access", type: "textarea" },
    ],
  },
  application: {
    about: [
      { name: "full_name", type: "text", required: true },
      { name: "email", type: "email", required: true },
      { name: "phone", type: "tel" },
      { name: "portfolio", type: "url" },
    ],
    experience: [
      { name: "role", type: "select", required: true },
      { name: "years", type: "number" },
      { name: "project", type: "textarea" },
    ],
    logistics: [
      { name: "start", type: "date" },
      { name: "notice", type: "select" },
      { name: "location", type: "radio" },
      { name: "permit", type: "radio", required: true },
    ],
  },
  intake: {
    patient: [
      { name: "full_name", type: "text", required: true },
      { name: "birth_date", type: "date", required: true },
      { name: "phone", type: "tel", required: true },
      { name: "emergency", type: "text" },
    ],
    history: [
      { name: "conditions", type: "checkbox" },
      { name: "medication", type: "textarea" },
      { name: "allergies", type: "textarea" },
    ],
    insurance: [
      { name: "provider", type: "select" },
      { name: "policy", type: "text" },
      { name: "consent", type: "checkbox", required: true },
    ],
  },
} satisfies Record<string, Record<string, SampleField[]>>;

export type SampleId = keyof typeof SAMPLES;

type SampleText = { (key: string): string; has(key: string): boolean; raw(key: string): string[] };

/** Builds a sample in the reader's language. `t` reads from the `samples` translations. */
export function sampleForm(id: SampleId, t: SampleText): FormDefinition {
  const text = (key: string) => (t.has(`${id}.${key}`) ? t(`${id}.${key}`) : "");
  const sections: [string, SampleField[]][] = Object.entries(SAMPLES[id]);
  return {
    formTitle: text("title"),
    formHeading: text("heading"),
    fields: sections.flatMap(([section, fields]) =>
      fields.map(({ name, type, required = false }): FormField => ({
        fieldName: name,
        fieldType: type,
        label: text(`fields.${name}`),
        placeholder: text(`placeholders.${name}`),
        required,
        options: t.has(`${id}.options.${name}`) ? t.raw(`${id}.options.${name}`) : [],
        section: text(`sections.${section}`),
      })),
    ),
  };
}
