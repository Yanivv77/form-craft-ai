"use client";

import { BriefcaseBusiness, Check, Presentation, Stethoscope } from "lucide-react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { sampleForm } from "@/app/_data/Samples";
import { Button } from "@/components/ui/button";

// The demo uses the same browser-managed choice controls as a live form.
const FormUi = dynamic(() => import("./FormUi"), { ssr: false });

const samples = [
  { id: "conference", icon: Presentation, theme: "corporate" },
  { id: "application", icon: BriefcaseBusiness, theme: "autumn" },
  { id: "intake", icon: Stethoscope, theme: "emerald" },
] as const;

export default function Examples() {
  const t = useTranslations("hero.examples");
  const text = useTranslations("samples");
  const [sample, setSample] = useState<(typeof samples)[number]>(samples[0]);
  const [done, setDone] = useState(false);

  return (
    <section id="examples" className="mx-auto grid w-[88%] max-w-[1220px] gap-8 py-16 md:grid-cols-[.8fr_1.2fr] md:gap-12 md:py-28">
      <div className="md:pt-8">
        <h2 className="text-balance text-3xl font-semibold tracking-tight sm:text-4xl">{t("title")}</h2>
        <p className="mb-6 mt-4 max-w-sm text-muted-foreground">{t("description")}</p>
        <div className="flex flex-wrap gap-2">
          {samples.map((item) => {
            const { id, icon: Icon } = item;
            return (
              <Button
                key={id}
                variant={id === sample.id ? "default" : "outline"}
                aria-pressed={id === sample.id}
                className="h-10 gap-2"
                onClick={() => {
                  setSample(item);
                  setDone(false);
                }}
              >
                <Icon size={18} aria-hidden="true" /> {text(`${id}.title`)}
              </Button>
            );
          })}
        </div>
        <blockquote className="mt-8 border-s ps-5 text-[15px] leading-7">
          {text(`${sample.id}.prompt`)}
        </blockquote>
      </div>
      <div className={`grid h-[600px] overflow-y-auto rounded-xl border bg-muted p-4 sm:p-8 ${done ? "items-center" : ""}`}>
        {done ? (
          <div role="status" className="text-center">
            <Check aria-hidden="true" className="mx-auto size-12 rounded-full bg-primary p-3 text-primary-foreground" />
            <p className="my-5 text-xl font-semibold">{t("success")}</p>
            <Button variant="outline" onClick={() => setDone(false)}>{t("retry")}</Button>
          </div>
        ) : (
          <FormUi
            key={sample.id}
            theme={sample.theme}
            style="none"
            definition={sampleForm(sample.id, text)}
            onSubmit={(event) => {
              event.preventDefault();
              setDone(true);
            }}
            footer={<button type="submit" className="btn btn-primary w-full">{t("submit")}</button>}
          />
        )}
      </div>
    </section>
  );
}
