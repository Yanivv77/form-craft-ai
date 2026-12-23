import "server-only";
import { GoogleGenAI, Type } from "@google/genai";
import { FIELD_TYPES, parseFormDefinition, type FormDefinition } from "./form-definition";

const DEFAULT_MODEL = "gemini-3.8-flash";
/** Gemini sometimes refuses a call or never answers it. A second try usually works, and gets time for a long form. */
const TRY_TIMEOUTS_MS = [20_000, 60_000];

const FIELD_RULES = `Give each field a unique snake_case English fieldName.
Give select, radio and multi-choice checkbox fields their options. Leave options empty for every other type.
Never ask for a password, PIN or other login secret.
When the form has more than 8 fields, group them: give each field a short section title and keep the fields of a section together. In shorter forms leave section empty.`;

const CREATE_INSTRUCTIONS = `You design web forms. Turn the user's description into a form definition.
Write the title, heading, sections, labels, placeholders and options in the language the description is written in.
An English description gets an English form, and a Hebrew description gets a Hebrew form. Never translate to another language, unless the description asks for it.
Include every question the description asks for, however long the form gets.
${FIELD_RULES}`;

const REVISE_INSTRUCTIONS = `You edit web forms. The user gives a form definition and a change to make.
Return the whole form with that change made. Leave everything the change does not mention exactly as it is, in the same order.
Keep the fieldName of every field you keep, because saved answers refer to it.
Write new text in the language of the form, unless the change asks for another one.
${FIELD_RULES}`;

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  required: ["formTitle", "formHeading", "fields"],
  properties: {
    formTitle: { type: Type.STRING },
    formHeading: { type: Type.STRING },
    fields: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        required: ["fieldName", "fieldType", "label", "placeholder", "required", "options", "section"],
        properties: {
          fieldName: { type: Type.STRING },
          fieldType: { type: Type.STRING, enum: [...FIELD_TYPES] },
          label: { type: Type.STRING },
          placeholder: { type: Type.STRING },
          required: { type: Type.BOOLEAN },
          options: { type: Type.ARRAY, items: { type: Type.STRING } },
          section: { type: Type.STRING },
        },
      },
    },
  },
};

export async function generateForm(description: string): Promise<FormDefinition> {
  return askForForm(CREATE_INSTRUCTIONS, description);
}

export async function reviseForm(form: FormDefinition, change: string): Promise<FormDefinition> {
  return askForForm(REVISE_INSTRUCTIONS, `Form definition:\n${JSON.stringify(form)}\n\nChange to make:\n${change}`);
}

async function askForForm(systemInstruction: string, contents: string): Promise<FormDefinition> {
  const [first, second] = TRY_TIMEOUTS_MS;
  try {
    return await askOnce(systemInstruction, contents, first);
  } catch (error) {
    console.warn("Gemini failed, trying once more", error);
    return askOnce(systemInstruction, contents, second);
  }
}

async function askOnce(systemInstruction: string, contents: string, timeout: number): Promise<FormDefinition> {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    contents,
    config: {
      httpOptions: { timeout },
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: RESPONSE_SCHEMA,
    },
  });

  const form = parseFormDefinition(response.text ?? "");
  if (form.fields.length === 0) throw new Error("Gemini returned a form without fields");
  return form;
}
