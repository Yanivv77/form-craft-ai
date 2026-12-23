import { MAX_OPTIONS, MAX_QUESTIONS } from "@/lib/forms/schema";
import { FIELD_TYPES } from "@/lib/forms/types";

const FIELD_RULES = `- Respond ONLY with JSON matching the schema — no markdown fences, no commentary.
- Use at most ${MAX_QUESTIONS} fields.
- Allowed field types: ${FIELD_TYPES.join(", ")}.
- Pick the most natural type per question: use email, url, number, or date when the answer is one of those; long_text for paragraph answers; select/radio for "pick one"; checkbox for "pick many".
- Every select, radio, and checkbox field must have between 2 and ${MAX_OPTIONS} concise options.
- Only text-like fields may include a "placeholder"; only choice fields may include "options".
- Mark a field "required" only when it is clearly essential.
- Never ask for a password, PIN, or other login secret.
- When the form has more than 8 fields, group them: give every field a short "section" title and keep the fields of a section together. In shorter forms leave "section" out.`;

export const SYSTEM_PROMPT = `You are a form-design assistant. Given a description, you produce a JSON form definition.

Rules:
- Write the title, description, section titles, every field label, and every option in the SAME language as the user's description.
- Set "locale" to the BCP-47 code of that language (e.g. "en", "he", "es", "fr").
- Include every question the description asks for. When it is short, keep the form focused — only the questions that matter.
${FIELD_RULES}`;

export const EDIT_SYSTEM_PROMPT = `You are a form-design assistant. You get a JSON form definition and a change to make to it. You produce the whole form with that change made.

Rules:
- Leave everything the change does not mention exactly as it is, in the same order.
- Keep the "ref" of every field you keep, because saved answers refer to it. Leave "ref" out of new fields, and out of a field that now asks for something else.
- Write new text in the language of the form, unless the change asks for another one.
- Set "locale" to the BCP-47 code of the language the form ends up in (e.g. "en", "he", "es", "fr").
${FIELD_RULES}`;

// Gemini structured-output schema (a pruned OpenAPI subset — NOT full JSON
// Schema). Ids are assigned server-side, so the model does not return them. An
// edit refers to existing fields by a short "ref" instead.
function responseSchema(fieldRef: Record<string, { type: "string" }>) {
	return {
		type: "object",
		properties: {
			title: { type: "string" },
			description: { type: "string" },
			locale: { type: "string" },
			fields: {
				type: "array",
				items: {
					type: "object",
					properties: {
						...fieldRef,
						section: { type: "string" },
						label: { type: "string" },
						type: { type: "string", enum: [...FIELD_TYPES] },
						required: { type: "boolean" },
						placeholder: { type: "string" },
						options: { type: "array", items: { type: "string" } },
					},
					required: ["label", "type", "required"],
					propertyOrdering: [
						...Object.keys(fieldRef),
						"section",
						"label",
						"type",
						"required",
						"placeholder",
						"options",
					],
				},
			},
		},
		required: ["title", "description", "fields"],
		propertyOrdering: ["title", "description", "locale", "fields"],
	};
}

export const GEMINI_RESPONSE_SCHEMA = responseSchema({});
export const GEMINI_EDIT_SCHEMA = responseSchema({ ref: { type: "string" } });
