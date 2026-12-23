import { Plus } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import Examples from "./Examples";
import HeroVideo from "./HeroVideo";
import Logo from "./Logo";
import StepPreview from "./StepPreview";

export default function Hero() {
  const t = useTranslations("hero");

  return (
    <main className="overflow-x-clip">
      <section className="mx-auto grid w-[88%] max-w-[1220px] grid-cols-1 items-center gap-12 pb-20 pt-8 text-center lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-12 lg:pb-28 lg:pt-14 xl:gap-16 lg:text-start">
        <div>
          <h1 className="text-[clamp(2.5rem,11vw,4rem)] font-semibold leading-[1.05] tracking-[-.03em] lg:text-[clamp(2.5rem,4.8vw,4.25rem)] rtl:leading-[1.15] rtl:tracking-normal">
            {t("title")}
            <span className="block whitespace-nowrap text-primary">{t("subtitle")}</span>
          </h1>
          <p className="mx-auto mt-6 max-w-[27em] text-balance text-[17px] leading-[1.55] text-muted-foreground lg:mx-0 lg:mt-6 lg:text-[clamp(1rem,1.5vw,1.25rem)]">
            {t("description")}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2 lg:justify-start">
            <Button asChild size="lg">
              <Link href="/dashboard">
                {t("createAIForm")}
              </Link>
            </Button>
            <Button asChild variant="ghost" size="lg">
              <a href="#examples">{t("demo")}</a>
            </Button>
          </div>
        </div>
        <HeroVideo />
      </section>

      <section id="how-it-works" className="bg-band py-16 text-band-foreground md:py-24">
        <div className="mx-auto w-[88%] max-w-[1220px]">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">{t("howItWorks")}</h2>
          <ol className="mt-10 grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
            {([1, 2, 3] as const).map((step) => (
              <li key={step} className="min-w-0">
                <StepPreview step={step} />
                <h3 className="mt-6 text-lg font-semibold">{t(`steps.step${step}Title`)}</h3>
                <p className="mt-2 max-w-[24rem] text-pretty leading-7 opacity-80">{t(`steps.step${step}Description`)}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <Examples />

      <section id="faq" className="mx-auto max-w-3xl px-6 pb-24 text-center">
        <h2 className="mb-8 text-3xl font-semibold tracking-tight sm:text-4xl">{t("faq.title")}</h2>
        {(["size", "editing", "sharing", "results"] as const).map((key) => (
          <details key={key} className="group border-b text-start">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-lg font-medium [&::-webkit-details-marker]:hidden">
              {t(`faq.${key}.question`)}
              <Plus aria-hidden="true" className="shrink-0 group-open:rotate-45 motion-safe:transition-transform" />
            </summary>
            <p className="pb-6 leading-7 text-muted-foreground">{t(`faq.${key}.answer`)}</p>
          </details>
        ))}
        <Button asChild size="lg" className="mt-12">
          <Link href="/dashboard">
            {t("getStartedToday")}
          </Link>
        </Button>
      </section>
      <footer className="flex justify-center border-t py-8"><Logo /></footer>
    </main>
  );
}
