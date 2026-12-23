import { own, type FormAnswers, type FormDefinition } from "./form-definition";

type StoredAnswer = FormAnswers[string] | { label: string }[];
export type StoredAnswers = Record<string, StoredAnswer>;

export type StoredResponse = {
  id: number;
  answers: StoredAnswers;
  /** YYYY-MM-DD, so it sorts as text. */
  date: string;
  /** The email of a signed-in respondent. Missing for guests. */
  respondent?: string;
};

export function answerText(answer: StoredAnswer | undefined): string {
  if (answer === undefined) return "";
  if (!Array.isArray(answer)) return String(answer);
  // Responses saved before the server rewrite hold checkbox answers as { label } objects.
  return answer.map((item) => (typeof item === "string" ? item : item.label)).join(", ");
}

const isLegacyCheckbox = (answer: StoredAnswer) =>
  Array.isArray(answer) && answer.length > 0 && answer.every((item) => typeof item === "object");

/**
 * The version before the server rewrite saved checkbox answers under the question's label, as { label } objects.
 * This puts them under the field's name, unless the label could mean something else.
 */
export function matchLegacyAnswers(form: FormDefinition, responses: StoredResponse[]): StoredResponse[] {
  const names = new Set(form.fields.map(({ fieldName }) => fieldName));
  const legacy = form.fields.filter(
    ({ fieldType, fieldName, label }) =>
      fieldType === "checkbox" && label !== fieldName && !names.has(label) && form.fields.filter((other) => other.label === label).length === 1,
  );
  return responses.map((response) => {
    const answers = { ...response.answers };
    for (const { fieldName, label } of legacy) {
      const answer = own(answers, label);
      if (Object.hasOwn(answers, fieldName) || !answer || !isLegacyCheckbox(answer)) continue;
      answers[fieldName] = answer;
      delete answers[label];
    }
    return { ...response, answers };
  });
}

/** One column per question. Answers to since-deleted fields keep their own column. */
export function answerColumns(form: FormDefinition, responses: StoredResponse[]): { key: string; label: string }[] {
  const labels = new Map(form.fields.map((field) => [field.fieldName, field.label]));
  const keys = new Set([...labels.keys(), ...responses.flatMap(({ answers }) => Object.keys(answers))]);
  return [...keys].map((key) => ({ key, label: labels.get(key) ?? key }));
}

/** A header row, then one row per response. */
export function toResponseTable(
  form: FormDefinition,
  stored: StoredResponse[],
  headers: { date: string; respondent: string },
): string[][] {
  const responses = matchLegacyAnswers(form, stored);
  const columns = answerColumns(form, responses);
  return [
    [headers.date, headers.respondent, ...columns.map(({ label }) => label)],
    ...responses.map(({ date, respondent = "", answers }) => [
      date,
      respondent,
      ...columns.map(({ key }) => answerText(own(answers, key))),
    ]),
  ];
}
