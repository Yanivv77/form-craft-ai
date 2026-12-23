import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import Logo from "@/app/_components/Logo";
import LanguageSwitcher from "@/app/_components/LanguageSwitcher";
import { PromptSheet } from "@/app/_components/PromptToForm";

export default function AuthLayout({ children }: { children: ReactNode }) {
  const t = useTranslations("hero");

  return (
    <main className="flex min-h-svh flex-col lg:grid lg:grid-cols-2">
      <div className="flex flex-col bg-band px-[6%] py-5 text-band-foreground lg:p-10">
        <div className="flex items-center justify-between [--primary:152_62%_40%]">
          <Logo />
          <LanguageSwitcher />
        </div>
        <div className="my-auto hidden flex-col items-center gap-6 py-8 text-center lg:flex">
          <PromptSheet className="mb-6 max-w-[480px]" />
          <h1 className="text-4xl font-semibold tracking-tight">
            {t("title")} <span className="block opacity-70">{t("subtitle")}</span>
          </h1>
        </div>
      </div>
      <div className="flex min-w-0 flex-1 items-center justify-center px-4 py-8">{children}</div>
    </main>
  );
}
