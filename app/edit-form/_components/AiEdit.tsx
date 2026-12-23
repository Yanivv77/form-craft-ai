"use client";

import { Loader2, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { MAX_AI_USES, MAX_DESCRIPTION_LENGTH } from "@/lib/limits";

type Props = {
  usesLeft: number;
  pending: boolean;
  disabled: boolean;
  /** Resolves to whether the change was made. */
  onChange: (instruction: string) => Promise<boolean>;
  /** Missing when there is no AI change to take back. */
  onUndo?: () => void;
};

/** Changes the whole form from one description. */
export default function AiEdit({ usesLeft, pending, disabled, onChange, onUndo }: Props) {
  const t = useTranslations("editor.ai");
  const uses = useTranslations("dashboard");
  const id = useId();
  const [instruction, setInstruction] = useState("");

  return (
    <form
      className="mb-6 border-b pb-6"
      onSubmit={async (event) => {
        event.preventDefault();
        if (await onChange(instruction)) setInstruction("");
      }}
    >
      <h2 className="mb-2 text-sm font-medium">{t("title")}</h2>
      <Label htmlFor={id} className="sr-only">{t("label")}</Label>
      <Textarea
        id={id}
        rows={4}
        dir="auto"
        className="resize-none [field-sizing:content] max-h-60 min-h-24"
        placeholder={t("placeholder")}
        maxLength={MAX_DESCRIPTION_LENGTH}
        disabled={pending}
        value={instruction}
        onChange={(event) => setInstruction(event.target.value)}
      />
      <Button type="submit" className="mt-3 w-full gap-2" disabled={pending || disabled || usesLeft === 0}>
        {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
        {t(pending ? "applying" : "apply")}
      </Button>
      {onUndo && (
        <Button type="button" variant="outline" className="mt-2 w-full gap-2" disabled={pending} onClick={onUndo}>
          <Undo2 aria-hidden="true" className="size-4" /> {t("undo")}
        </Button>
      )}
      <p className="mt-2 text-[13px] tabular-nums text-muted-foreground">
        {usesLeft === 0 ? t("errors.noAiUses") : uses("aiUsesLeft", { left: usesLeft, max: MAX_AI_USES })}
      </p>
    </form>
  );
}
