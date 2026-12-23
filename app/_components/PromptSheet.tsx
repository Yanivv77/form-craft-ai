import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Each part of the prompt has the color of the form section it turns into.
const LINES = {
  company: "decoration-tab-yellow",
  contacts: "decoration-tab-red",
  payment: "decoration-tab-green",
  compliance: "decoration-tab-blue",
} as const;

/** The sample prompt, with each phrase marked in the color of its section. */
export function PromptSheet({ className }: { className?: string }) {
  const t = useTranslations("hero");
  const samples = useTranslations("samples");

  const phrase = (id: keyof typeof LINES) =>
    function Phrase(chunks: ReactNode) {
      return (
        <mark className={cn("bg-transparent font-medium text-foreground underline decoration-2 underline-offset-[6px]", LINES[id])}>{chunks}</mark>
      );
    };

  return (
    <figure className={cn("rounded-xl border bg-card p-5 text-start text-foreground shadow-sm sm:p-6", className)}>
      <figcaption className="mb-2 text-sm text-muted-foreground">{t("prompt")}</figcaption>
      <p className="text-pretty text-[15px] leading-7 sm:leading-8">
        {samples.rich("vendor.prompt", {
          company: phrase("company"),
          contacts: phrase("contacts"),
          payment: phrase("payment"),
          compliance: phrase("compliance"),
        })}
      </p>
    </figure>
  );
}
