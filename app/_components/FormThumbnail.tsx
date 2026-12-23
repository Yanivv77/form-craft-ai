import { toSections, type FieldType } from "@/lib/form-definition";
import type { SavedForm } from "@/lib/forms";
import { cn } from "@/lib/utils";

const TALL = new Set<FieldType>(["textarea"]);
const CHOICE = new Set<FieldType>(["radio", "checkbox"]);

/** A map of the form in its own theme and background. It draws every question, so a long form looks long. */
export default function FormThumbnail({ form }: { form: SavedForm }) {
  return (
    <div
      aria-hidden="true"
      className="flex h-[60px] w-14 shrink-0 justify-center overflow-hidden rounded-lg border bg-muted px-1.5 pt-1.5"
      style={{ backgroundImage: form.background }}
    >
      <div
        data-theme={form.theme}
        className="flex h-full w-full flex-col gap-1 overflow-hidden rounded-t bg-base-100 px-1.5 pt-1.5 text-base-content"
      >
        {toSections(form.definition.fields).map(({ title, fields }) => (
          <div key={fields[0].fieldName} className="grid shrink-0 grid-cols-2 gap-[3px]">
            {title && <span className="col-span-2 h-[3px] w-3/5 rounded-full bg-[oklch(var(--p))]" />}
            {fields.map(({ fieldName, fieldType }) => (
              <span
                key={fieldName}
                className={cn(
                  "h-[3px] rounded-[1px] bg-base-content/25",
                  TALL.has(fieldType) && "col-span-2 h-[7px]",
                  CHOICE.has(fieldType) && "col-span-2 w-2/3 bg-transparent bg-[radial-gradient(circle,currentColor_1.2px,transparent_1.5px)] bg-[length:6px_3px] opacity-60",
                )}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
