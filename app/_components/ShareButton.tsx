"use client";

import { Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button, type ButtonProps } from "@/components/ui/button";

type Props = Pick<ButtonProps, "variant" | "size" | "className"> & {
  formId: number;
  title: string;
};

export default function ShareButton({ formId, title, ...buttonProps }: Props) {
  const t = useTranslations();

  const share = async () => {
    const url = `${window.location.origin}/aiform/${formId}`;
    if (navigator.share) {
      // Rejects when the user closes the share sheet, which needs no feedback.
      await navigator.share({ title, text: t("editForm.shareDialog.text"), url }).catch(() => {});
      return;
    }
    await navigator.clipboard.writeText(url);
    toast(t("share.copied"));
  };

  return (
    <Button {...buttonProps} onClick={share}>
      <Share2 className="h-4 w-4" /> {t("editForm.navigation.share")}
    </Button>
  );
}
