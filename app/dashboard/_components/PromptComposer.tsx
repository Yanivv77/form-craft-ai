"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { createForm } from "@/app/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { MAX_DESCRIPTION_LENGTH } from "@/lib/limits";

const STARTERS = ["conference", "application", "intake"] as const;

/** The prompt box with its starter prompts. The parent draws the frame. */
export default function PromptComposer() {
  const t = useTranslations("dashboard");
  const samples = useTranslations("samples");
  const [description, setDescription] = useState("");
  const [pending, startTransition] = useTransition();

  const onCreate = () =>
    startTransition(async () => {
      const { error } = await createForm(description);
      toast.error(t(`errors.${error}`));
    });

  return (
    <div>
      <Textarea
        aria-label={t("formDescription")}
        className="max-h-[50vh] min-h-32 resize-none rounded-none border-0 bg-transparent p-0 text-base leading-7 shadow-none focus-visible:ring-0 [field-sizing:content]"
        placeholder={t("promptExample")}
        maxLength={MAX_DESCRIPTION_LENGTH}
        disabled={pending}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-t pt-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>{t("startFrom")}</span>
          {STARTERS.map((id) => (
            <Button key={id} variant="outline" size="sm" className="text-foreground" disabled={pending} onClick={() => setDescription(samples(`${id}.prompt`))}>
              {samples(`${id}.title`)}
            </Button>
          ))}
        </div>
        <div className="ms-auto flex items-center gap-4">
          {description && (
            <span className="text-[13px] tabular-nums text-muted-foreground">
              {t("promptLength", { used: description.length, max: MAX_DESCRIPTION_LENGTH })}
            </span>
          )}
          <Button className="h-10 gap-2 px-5" disabled={pending} onClick={onCreate}>
            {pending && <Loader2 aria-hidden="true" className="size-4 animate-spin" />}
            {t(pending ? "creating" : "createForm")}
          </Button>
        </div>
      </div>
    </div>
  );
}
