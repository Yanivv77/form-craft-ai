"use client";

import { Edit } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ACTION } from "./FieldEdit";

type Texts = Record<string, { label: string; value: string }>;
type Props<T extends Texts> = {
  /** Names the button that opens it. */
  label: string;
  texts: T;
  onSave: (values: Record<keyof T, string>) => void;
};

/** A pencil button that edits a few short texts, such as the form's title. */
export default function TextEdit<T extends Texts>({ label, texts, onSave }: Props<T>) {
  const t = useTranslations("editForm.field");
  const id = useId();
  const [open, setOpen] = useState(false);

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // React sends this event through the popover to the form being edited.
    event.stopPropagation();
    const data = new FormData(event.currentTarget);
    onSave(Object.fromEntries(Object.keys(texts).map((key) => [key, String(data.get(key)).trim()])) as Record<keyof T, string>);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger aria-label={label} title={label} className={`${ACTION} shrink-0`}>
        <Edit className="size-4" />
      </PopoverTrigger>
      <PopoverContent align="end">
        <form onSubmit={onSubmit} className="space-y-4">
          {Object.entries(texts).map(([key, { label, value }]) => (
            <div key={key} className="space-y-2">
              <Label htmlFor={`${id}-${key}`}>{label}</Label>
              <Input id={`${id}-${key}`} name={key} dir="auto" defaultValue={value} />
            </div>
          ))}
          <Button type="submit" size="sm">{t("update")}</Button>
        </form>
      </PopoverContent>
    </Popover>
  );
}
