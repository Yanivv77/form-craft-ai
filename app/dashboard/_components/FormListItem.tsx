"use client";

import { SquareArrowOutUpRight, Trash } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { toast } from "sonner";
import ConfirmDialog from "@/app/_components/ConfirmDialog";
import ShareButton from "@/app/_components/ShareButton";
import { deleteForm } from "@/app/actions";
import { Button } from "@/components/ui/button";
import FormRow from "./FormRow";

export default function FormListItem({ form }: Pick<ComponentProps<typeof FormRow>, "form">) {
  const { id, definition } = form;
  const t = useTranslations("dashboard");
  const preview = useTranslations("editForm.navigation")("livePreview");

  const onDelete = async () => {
    if (await deleteForm(id).catch(() => false)) toast(t("forms.formDeleted"));
    else toast.error(t("errors.deleteFailed"));
  };

  return (
    <FormRow form={form} href={`/edit-form/${id}`}>
      <ShareButton formId={id} title={definition.formTitle} variant="outline" size="sm" className="me-1 gap-2" />
      <Button asChild variant="ghost" size="icon" className="text-muted-foreground">
        <Link href={`/aiform/${id}`} target="_blank" aria-label={preview} title={preview}>
          <SquareArrowOutUpRight className="size-4 rtl:-scale-x-100" />
        </Link>
      </Button>
      <ConfirmDialog title={t("deleteConfirm.title")} description={t("deleteConfirm.description")} onConfirm={onDelete}>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("delete")}
          title={t("delete")}
          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash className="size-4" />
        </Button>
      </ConfirmDialog>
    </FormRow>
  );
}
