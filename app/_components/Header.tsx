"use client";

import { UserButton, useUser } from "@clerk/nextjs";
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import LanguageSwitcher from "./LanguageSwitcher";
import Logo from "./Logo";

const sections = ["how-it-works", "examples", "faq"] as const;

export default function Header({ home = false }: { home?: boolean }) {
  const t = useTranslations("header");
  const { isSignedIn } = useUser();
  const [open, setOpen] = useState(false);

  return (
    <header className={home ? "px-4 sm:px-[6%]" : "border-b bg-card px-4"}>
      <div className={home ? "mx-auto flex max-w-[1220px] items-center justify-between py-5 sm:py-6" : "flex items-center justify-between py-3"}>
        <Logo />
        <div className="flex items-center gap-2 sm:gap-4 lg:gap-8">
          {home && (
            <nav className="hidden items-center gap-6 text-[15px] font-medium lg:flex lg:gap-10">
              {sections.map((section) => (
                <a key={section} href={`#${section}`} className="hover:text-primary">{t(section)}</a>
              ))}
            </nav>
          )}
          <div className="hidden lg:block"><LanguageSwitcher /></div>
          {home && <Button
            asChild
            className={`h-9 px-3 sm:h-10 sm:px-4 ${isSignedIn ? "max-[430px]:hidden" : ""}`}
          >
            <Link href={isSignedIn ? "/dashboard" : "/sign-in"}>
              {t(isSignedIn ? "dashboard" : "getStarted")}
            </Link>
          </Button>}
          {isSignedIn && <UserButton />}
          <button
            className="lg:hidden"
            aria-label={t("menu")}
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            {open ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="grid justify-items-center gap-4 border-t py-4 font-medium lg:hidden">
          {home && isSignedIn && <Link href="/dashboard" className="min-[431px]:hidden">{t("dashboard")}</Link>}
          {home && sections.map((section) => (
            <a key={section} href={`#${section}`} onClick={() => setOpen(false)}>{t(section)}</a>
          ))}
          <LanguageSwitcher />
        </nav>
      )}
    </header>
  );
}
