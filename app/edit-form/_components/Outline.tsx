"use client";

import { useTranslations } from "next-intl";
import { toSections, type FormField } from "@/lib/form-definition";

/** Every question in order. Picking one scrolls the form to it. */
export default function Outline({ fields }: { fields: FormField[] }) {
  const t = useTranslations("editor");
  const jumpTo = (field: FormField) =>
    document.getElementById(`${field.fieldName}-field`)?.scrollIntoView({ block: "center" });

  return (
    <nav aria-label={t("outline")}>
      {toSections(fields).map(({ title, fields }, index) => (
        <div key={fields[0].fieldName} className="mb-5">
          {title && (
            <h2 className="mb-1 flex gap-2 px-2 text-sm font-medium">
              <span aria-hidden="true" className="tabular-nums text-primary">{index + 1}</span>
              <span dir="auto" className="typed-line">{title}</span>
            </h2>
          )}
          <ul>
            {fields.map((field) => (
              <li key={field.fieldName}>
                <button
                  type="button"
                  onClick={() => jumpTo(field)}
                  dir="auto"
                  className="typed-line block h-8 w-full rounded-md px-2 text-[13px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
                >
                  {field.label}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
