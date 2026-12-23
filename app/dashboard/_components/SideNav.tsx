"use client";

import { LibraryBig, Menu, MessageSquare } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import { MAX_AI_USES, MAX_FORMS } from "@/lib/limits";
import { cn } from "@/lib/utils";
import CreateForm from "./CreateForm";

const MENU = [
  { label: "myForms", icon: LibraryBig, path: "/dashboard" },
  { label: "myResponses", icon: MessageSquare, path: "/dashboard/responses" },
] as const;

type Props = { formCount: number; aiUsesLeft: number };

export default function SideNav(counts: Props) {
  const t = useTranslations("dashboard");
  const [open, setOpen] = useState(false);

  return (
    <>
      <header className="flex items-center justify-between border-b bg-card px-4 py-2 md:hidden">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="ghost" aria-label={t("toggleMenu")}>
              <Menu size={24} />
            </Button>
          </DialogTrigger>
          <DialogContent
            aria-describedby={undefined}
            className="left-0 top-0 h-full w-64 max-w-none translate-x-0 translate-y-0 p-0 pt-10 rtl:left-auto rtl:right-0 data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left rtl:data-[state=closed]:slide-out-to-right rtl:data-[state=open]:slide-in-from-right"
          >
            <DialogTitle className="sr-only">{t("sidebarNavigation")}</DialogTitle>
            <NavContent {...counts} onNavigate={() => setOpen(false)} />
          </DialogContent>
        </Dialog>
        <span className="font-medium">{t("title")}</span>
      </header>
      <aside className="hidden w-64 shrink-0 border-e bg-card md:block" aria-label={t("sidebarNavigation")}>
        <div className="sticky top-0 h-[calc(100svh-65px)]">
          <NavContent {...counts} />
        </div>
      </aside>
    </>
  );
}

function NavContent({ formCount, aiUsesLeft, onNavigate }: Props & { onNavigate?: () => void }) {
  const t = useTranslations("dashboard");
  const path = usePathname();

  return (
    <nav className="flex h-full flex-col gap-1 bg-card p-4">
      {MENU.map(({ label, icon: Icon, path: href }) => {
        // A form's responses sit under Responses. Every page sits under /dashboard, so that one must match fully.
        const current = path === href || (href !== "/dashboard" && path.startsWith(`${href}/`));
        return (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={current ? "page" : undefined}
            className={cn(
              "flex h-10 items-center gap-3 rounded-lg px-3 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              current && "bg-primary font-semibold text-primary-foreground hover:bg-primary hover:text-primary-foreground",
            )}
          >
            <Icon aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
            <span>{t(label)}</span>
          </Link>
        );
      })}
      <div className="mt-auto w-full pt-6">
        {path !== "/dashboard" && <CreateForm className="mb-4 w-full" />}
        <Progress value={(formCount / MAX_FORMS) * 100} aria-label={t("filesCreated")} />
        <p className="mt-2 text-center text-[13px] tabular-nums text-muted-foreground">
          <strong className="font-medium text-foreground">{formCount}</strong> {t("outOf")} <strong className="font-medium text-foreground">{MAX_FORMS}</strong> {t("filesCreated")}
        </p>
        <p className="mt-1 text-center text-[13px] tabular-nums text-muted-foreground">
          {t("aiUsesLeft", { left: aiUsesLeft, max: MAX_AI_USES })}
        </p>
      </div>
    </nav>
  );
}
