export const DB_PORT = 54329;
export const GEMINI_PORT = 54330;

export const appEnv = {
  DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${DB_PORT}/postgres`,
  GEMINI_API_KEY: "fake",
  GOOGLE_GEMINI_BASE_URL: `http://127.0.0.1:${GEMINI_PORT}`,
};

export const generatedForm = {
  formTitle: "Yoga retreat",
  formHeading: "Save your spot",
  fields: [
    { fieldName: "full_name", fieldType: "text", label: "Full name", placeholder: "Your name", required: true, options: [], section: "Your details" },
    { fieldName: "email", fieldType: "email", label: "Email", placeholder: "you@example.com", required: true, options: [], section: "Your details" },
    { fieldName: "room", fieldType: "select", label: "Room", placeholder: "Pick a room", required: true, options: ["Shared", "Private"], section: "Your stay" },
    { fieldName: "level", fieldType: "radio", label: "Level", placeholder: "", required: true, options: ["Beginner", "Advanced"], section: "Your stay" },
    { fieldName: "meals", fieldType: "checkbox", label: "Meals", placeholder: "", required: false, options: ["Breakfast", "Dinner"], section: "Your stay" },
    { fieldName: "notes", fieldType: "textarea", label: "Notes", placeholder: "Anything else?", required: false, options: [], section: "Your stay" },
  ],
};

/** What the fake Gemini answers when it is asked to change a form. */
export const revisedForm = {
  ...generatedForm,
  fields: [
    ...generatedForm.fields,
    { fieldName: "iban", fieldType: "text", label: "IBAN", placeholder: "", required: false, options: [], section: "Bank details" },
  ],
};
