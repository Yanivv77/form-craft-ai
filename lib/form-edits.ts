import { toSections, type FormField } from "./form-definition";

export function blankField(section: string): FormField {
  return {
    // Random, so answers to a deleted question can never show up under a new one.
    fieldName: `q_${crypto.randomUUID().slice(0, 8)}`,
    fieldType: "text",
    label: "",
    placeholder: "",
    required: false,
    options: [],
    section,
  };
}

/** Adds a field to the section that ends with `last`. Two sections can share a title, so the title alone does not say which. */
export function addField(fields: FormField[], field: FormField, last?: FormField): FormField[] {
  if (!last || last.section !== field.section) return putField(fields, field);
  return fields.toSpliced(fields.indexOf(last) + 1, 0, field);
}

/** Replaces the field with this name, or adds it. A field that enters a section goes to the end of it. */
export function putField(fields: FormField[], field: FormField): FormField[] {
  const index = fields.findIndex(({ fieldName }) => fieldName === field.fieldName);
  const old = fields[index];
  if (old?.section === field.section) return fields.with(index, field);

  const rest = fields.filter((other) => other !== old);
  const lastOf = (section: string) => rest.findLastIndex((other) => other.section === section);
  let after = lastOf(field.section);
  // A new section starts below the section its first field came from, so it does not split that one.
  if (after < 0) after = old ? lastOf(old.section) : rest.length - 1;
  if (after < 0) after = index - 1;
  return rest.toSpliced(after + 1, 0, field);
}

/** Moves a field one place. At the edge of its section it first joins the next one, so no section is split. */
export function moveField(fields: FormField[], fieldName: string, step: -1 | 1): FormField[] {
  const index = fields.findIndex((field) => field.fieldName === fieldName);
  const field = fields[index];
  const neighbour = fields[index + step];
  if (!field || !neighbour) return fields;
  if (neighbour.section !== field.section) return fields.with(index, { ...field, section: neighbour.section });
  return fields.with(index, neighbour).with(index + step, field);
}

/** Renames the section that starts with this field. */
export function renameSection(fields: FormField[], firstFieldName: string, title: string): FormField[] {
  return toSections(fields).flatMap((section) =>
    section.fields[0].fieldName === firstFieldName
      ? section.fields.map((field) => ({ ...field, section: title.trim() }))
      : section.fields,
  );
}
