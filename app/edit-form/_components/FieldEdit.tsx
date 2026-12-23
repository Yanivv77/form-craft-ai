"use client";

import { ArrowDown, ArrowUp, Edit, Trash } from "lucide-react";
import { useTranslations } from "next-intl";
import ConfirmDialog from "@/app/_components/ConfirmDialog";
import type { FormField } from "@/lib/form-definition";
import FieldDialog from "./FieldDialog";

type Props = {
  field: FormField;
  sections: string[];
  /** Missing when the field cannot go further that way. */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onSave: (field: FormField) => void;
  onDelete: () => void;
};

// Colors come from the form's own theme, so the icons stay readable on dark forms.
export const ACTION =
  "rounded-md p-1.5 opacity-60 transition-[opacity,background-color] hover:bg-base-content/10 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current disabled:pointer-events-none disabled:opacity-20";

/** The buttons next to a question in the editor. */
export default function FieldEdit({ field, sections, onMoveUp, onMoveDown, onSave, onDelete }: Props) {
  const t = useTranslations("editForm.field");
  const name = (action: "edit" | "delete" | "moveUp" | "moveDown") => `${t(action)}: ${field.label}`;

  return (
    <div className="-my-1 flex shrink-0">
      <button type="button" aria-label={name("moveUp")} title={t("moveUp")} className={ACTION} disabled={!onMoveUp} onClick={onMoveUp}>
        <ArrowUp className="size-4" />
      </button>
      <button type="button" aria-label={name("moveDown")} title={t("moveDown")} className={ACTION} disabled={!onMoveDown} onClick={onMoveDown}>
        <ArrowDown className="size-4" />
      </button>
      <FieldDialog title={t("edit")} submitLabel={t("update")} field={field} sections={sections} onSave={onSave}>
        <button type="button" aria-label={name("edit")} title={t("edit")} className={ACTION}>
          <Edit className="size-4" />
        </button>
      </FieldDialog>
      <ConfirmDialog title={t("deleteTitle")} description={t("deleteDescription")} onConfirm={onDelete}>
        <button type="button" aria-label={name("delete")} title={t("delete")} className={ACTION}>
          <Trash className="size-4" />
        </button>
      </ConfirmDialog>
    </div>
  );
}
