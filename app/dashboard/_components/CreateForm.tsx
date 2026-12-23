"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import PromptComposer from "./PromptComposer";

/** Opens the prompt sheet from pages that do not show it. */
export default function CreateForm({ className }: Pick<ButtonProps, "className">) {
  const t = useTranslations("dashboard");

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button className={className} variant="outline">
          <Plus aria-hidden="true" className="me-2 size-4" /> {t("createForm")}
        </Button>
      </DialogTrigger>
      <DialogContent className="w-[92%] max-w-2xl rounded-xl p-5">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">{t("createNewForm")}</DialogTitle>
          <DialogDescription>{t("formDescription")}</DialogDescription>
        </DialogHeader>
        <PromptComposer />
      </DialogContent>
    </Dialog>
  );
}
