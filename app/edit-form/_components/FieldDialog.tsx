"use client";

import { useLocale, useTranslations } from "next-intl";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { asksForPassword, FIELD_TYPES, isChoice, type FieldType, type FormField } from "@/lib/form-definition";

const WITH_PLACEHOLDER = new Set<FieldType>(["text", "textarea", "email", "tel", "number", "url", "select"]);

type FieldFormProps = {
  field: FormField;
  /** The sections the form already has, offered as suggestions. */
  sections: string[];
  submitLabel: string;
  onSave: (field: FormField) => void;
};

type Props = FieldFormProps & { title: string; children: ReactNode };

/** Edits everything about one question. `children` is the button that opens it. */
export default function FieldDialog({ title, children, onSave, ...formProps }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent aria-describedby={undefined} className="max-h-[90svh] w-[92%] max-w-md overflow-y-auto rounded-xl p-5 sm:p-6">
        <DialogTitle>{title}</DialogTitle>
        <FieldForm
          {...formProps}
          onSave={(field) => {
            onSave(field);
            setOpen(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Mounted with the dialog, so every opening starts from the saved field. */
function FieldForm({ field, sections, submitLabel, onSave }: FieldFormProps) {
  const t = useTranslations("editForm.field");
  const types = useTranslations("editForm.types");
  const dir = useLocale() === "he" ? "rtl" : "ltr";
  const id = useId();
  const [draft, setDraft] = useState(field);
  const [options, setOptions] = useState(field.options.join("\n"));
  const [problem, setProblem] = useState<"label" | "password" | "options">();
  const change = (part: Partial<FormField>) => setDraft({ ...draft, ...part });

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    // React sends this event through the dialog to the form being edited.
    event.stopPropagation();
    const label = draft.label.trim();
    const list = isChoice(draft.fieldType)
      ? [...new Set(options.split("\n").map((option) => option.trim()).filter(Boolean))]
      : [];
    if (!label) return setProblem("label");
    if (asksForPassword(label, draft.fieldType)) return setProblem("password");
    // A checkbox without options is a single box, which is fine.
    if (list.length === 0 && draft.fieldType !== "checkbox" && isChoice(draft.fieldType)) return setProblem("options");
    onSave({ ...draft, label, options: list, section: draft.section.trim() });
  };

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor={`${id}-label`}>{t("label")}</Label>
        <Input id={`${id}-label`} dir="auto" value={draft.label} aria-invalid={problem === "label" || problem === "password"} onChange={(e) => change({ label: e.target.value })} />
      </div>
      <div className="space-y-2">
        <Label htmlFor={`${id}-type`}>{t("type")}</Label>
        <Select dir={dir} value={draft.fieldType} onValueChange={(type: FieldType) => change({ fieldType: type })}>
          <SelectTrigger id={`${id}-type`}><SelectValue /></SelectTrigger>
          <SelectContent>
            {FIELD_TYPES.map((type) => <SelectItem key={type} value={type}>{types(type)}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>
      {isChoice(draft.fieldType) && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-options`}>{t("options")}</Label>
          <Textarea id={`${id}-options`} dir="auto" rows={4} value={options} aria-invalid={problem === "options"} onChange={(e) => setOptions(e.target.value)} />
        </div>
      )}
      {WITH_PLACEHOLDER.has(draft.fieldType) && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-placeholder`}>{t("placeholder")}</Label>
          <Input id={`${id}-placeholder`} dir="auto" value={draft.placeholder} onChange={(e) => change({ placeholder: e.target.value })} />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor={`${id}-section`}>{t("section")}</Label>
        <Input id={`${id}-section`} dir="auto" list={`${id}-sections`} value={draft.section} aria-describedby={`${id}-hint`} onChange={(e) => change({ section: e.target.value })} />
        <datalist id={`${id}-sections`}>
          {sections.map((section) => <option key={section} value={section} />)}
        </datalist>
        <p id={`${id}-hint`} className="text-[13px] text-muted-foreground">{t("sectionHint")}</p>
      </div>
      <div className="flex items-center gap-3">
        <Checkbox id={`${id}-required`} checked={draft.required} onCheckedChange={(checked) => change({ required: checked === true })} />
        <Label htmlFor={`${id}-required`}>{t("required")}</Label>
      </div>
      {problem && <p role="alert" className="text-sm font-medium text-destructive">{t(`problems.${problem}`)}</p>}
      <Button type="submit" className="w-full">{submitLabel}</Button>
    </form>
  );
}
