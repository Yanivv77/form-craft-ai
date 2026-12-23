"use client";

import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { sampleForm } from "@/app/_data/Samples";
import { toSections } from "@/lib/form-definition";
import { cn } from "@/lib/utils";
import { FormFields } from "./FormUi";

// Each phrase of the prompt shares its color with the section it turned into.
const COLORS = {
  company: { line: "decoration-tab-yellow", dot: "bg-tab-yellow" },
  contacts: { line: "decoration-tab-red", dot: "bg-tab-red" },
  payment: { line: "decoration-tab-green", dot: "bg-tab-green" },
  compliance: { line: "decoration-tab-blue", dot: "bg-tab-blue" },
} as const;
type SectionId = keyof typeof COLORS;
const SECTION_IDS = Object.keys(COLORS) as SectionId[];

/** The sample prompt, with each phrase marked in the color of its section. */
export function PromptSheet({ className }: { className?: string }) {
  const t = useTranslations("hero");
  const samples = useTranslations("samples");

  const phrase = (id: SectionId) =>
    function Phrase(chunks: ReactNode) {
      return (
        <mark className={cn("bg-transparent font-medium text-foreground underline decoration-2 underline-offset-[6px]", COLORS[id].line)}>{chunks}</mark>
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

export default function PromptToForm() {
  const t = useTranslations("hero");
  const samples = useTranslations("samples");
  const [active, setActive] = useState<SectionId>("payment");

  const form = sampleForm("vendor", samples);
  const sections = toSections(form.fields);

  return (
    <div className="mx-auto w-full max-w-[580px] text-start">
      <PromptSheet />
      <div data-theme="corporate" className="mt-4 rounded-xl border border-border bg-base-100 text-base-content shadow-sm">
        <h2 className="px-5 pt-5 text-lg font-semibold sm:px-6">{form.formTitle}</h2>
        <div role="group" aria-label={t("sections")} className="mt-2 flex gap-4 border-b px-5 max-[380px]:gap-2.5 sm:gap-6 sm:px-6 lg:max-xl:gap-4">
          {SECTION_IDS.map((id, index) => (
            <button
              key={id}
              type="button"
              aria-pressed={id === active}
              onClick={() => setActive(id)}
              className="-mb-px flex min-w-0 items-center gap-2 border-b-2 border-transparent py-3 text-[13px] text-muted-foreground max-[380px]:text-xs transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring aria-pressed:border-foreground aria-pressed:font-medium aria-pressed:text-foreground sm:text-sm"
            >
              <span aria-hidden="true" className={cn("size-2 shrink-0 rounded-full max-[430px]:hidden lg:max-xl:hidden", COLORS[id].dot)} />
              <span className="truncate">{sections[index].title}</span>
            </button>
          ))}
        </div>
        <div className="p-5 sm:p-6">
          {/* Every section stays in the same grid cell, so the sheet keeps its height when the tab changes. */}
          <div className="grid">
            {sections.map(({ title, fields }, index) => (
              <div
                key={title}
                role="group"
                aria-label={title}
                className={cn("[grid-area:1/1]", SECTION_IDS[index] !== active && "invisible")}
              >
                <FormFields fields={fields} sideBySide />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
