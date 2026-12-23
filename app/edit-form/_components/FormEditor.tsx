"use client";

import { ArrowLeft, Plus, SquareArrowOutUpRight } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import FormUi from "@/app/_components/FormUi";
import ShareButton from "@/app/_components/ShareButton";
import { changeForm, saveSettings } from "@/app/actions";
import { Button } from "@/components/ui/button";
import type { FormDefinition, FormField } from "@/lib/form-definition";
import { addField, blankField, moveField, putField, renameSection } from "@/lib/form-edits";
import type { FormSettings } from "@/lib/form-settings";
import type { SavedForm } from "@/lib/forms";
import AiEdit from "./AiEdit";
import Controller from "./Controller";
import FieldDialog from "./FieldDialog";
import FieldEdit from "./FieldEdit";
import Outline from "./Outline";
import TextEdit from "./TextEdit";
import { useSavedDefinition } from "./useSavedDefinition";

// The side panels scroll on their own, so they stay in reach however long the form is.
const PANEL = "bg-card lg:sticky lg:top-16 lg:h-[calc(100vh-4rem)] lg:overflow-y-auto";

export default function FormEditor({ form, aiUsesLeft }: { form: SavedForm; aiUsesLeft: number }) {
  const t = useTranslations();
  const { definition, state, update, save, replace } = useSavedDefinition(form, () => toast(t("editForm.toast.updated")));
  const [settings, setSettings] = useState<FormSettings>(form);

  const [usesLeft, setUsesLeft] = useState(aiUsesLeft);
  const [beforeAi, setBeforeAi] = useState<FormDefinition>();
  const [aiPending, startAiChange] = useTransition();

  const { fields } = definition;
  const sections = [...new Set(fields.map(({ section }) => section).filter(Boolean))];

  const edit = (change: Partial<FormDefinition>) => {
    // Taking back the AI change would now also take back this edit.
    setBeforeAi(undefined);
    update(change);
  };

  const changeWithAi = (instruction: string) =>
    new Promise<boolean>((resolve) =>
      startAiChange(async () => {
        const result = await changeForm(form.id, instruction, definition).catch(() => ({ error: "failed" as const }));
        if ("error" in result) {
          toast.error(t(`editor.ai.errors.${result.error}`));
          if (result.error === "noAiUses") setUsesLeft(0);
          return resolve(false);
        }
        setBeforeAi(definition);
        replace(result.definition);
        setUsesLeft((left) => Math.max(0, left - 1));
        toast(t("editor.ai.done"));
        resolve(true);
      }),
    );

  const updateSettings = (change: Partial<FormSettings>) => {
    setSettings({ ...settings, ...change });
    void saveSettings(form.id, change)
      .catch(() => false)
      .then((saved) => (saved ? toast(t("editForm.toast.updated")) : toast.error(t("editForm.toast.error"))));
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-card px-4 sm:px-6">
        <Button asChild variant="ghost" className="-ms-2 gap-2 px-2 text-muted-foreground">
          <Link href="/dashboard">
            <ArrowLeft className="size-4 rtl:rotate-180" /> {t("editForm.navigation.back")}
          </Link>
        </Button>
        <div className="hidden min-w-0 border-s ps-4 md:block">
          <p dir="auto" className="typed-line font-medium">{definition.formTitle}</p>
          <p className="text-[13px] leading-4 text-muted-foreground">{t("dashboard.questions", { count: fields.length })}</p>
        </div>
        <div className="ms-auto flex shrink-0 gap-2">
          <Button asChild variant="outline" className="gap-2">
            <Link href={`/aiform/${form.id}`} target="_blank">
              <SquareArrowOutUpRight className="size-4 rtl:-scale-x-100" /> {t("editForm.navigation.livePreview")}
            </Link>
          </Button>
          <ShareButton formId={form.id} title={definition.formTitle} className="gap-2" />
        </div>
      </header>
      {(state === "failed" || state === "changedElsewhere") && (
        <div role="alert" className="sticky top-16 z-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 border-b bg-destructive px-4 py-2.5 text-sm font-medium text-destructive-foreground">
          {t(`editForm.unsaved.${state}`)}
          <Button size="sm" variant="outline" className="text-foreground" onClick={() => (state === "failed" ? void save() : window.location.reload())}>
            {t(state === "failed" ? "editForm.unsaved.retry" : "editForm.unsaved.reload")}
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_300px]">
        <aside className={`${PANEL} hidden border-e p-3 pt-5 xl:block`}>
          <Outline fields={fields} />
        </aside>
        <aside className={`${PANEL} border-b p-5 lg:border-b-0 lg:border-e xl:order-last xl:border-e-0 xl:border-s`}>
          <AiEdit
            usesLeft={usesLeft}
            pending={aiPending}
            // The AI works on the stored form, so an edit that is not stored yet would be lost.
            disabled={state !== "saved"}
            onChange={changeWithAi}
            onUndo={beforeAi && (() => edit(beforeAi))}
          />
          <Controller settings={settings} onChange={updateSettings} />
        </aside>
        <div
          className="flex items-start justify-center bg-muted p-3 sm:p-8"
          style={{ backgroundImage: settings.background }}
          // An edit made now would be lost when the AI's version arrives.
          inert={aiPending}
          aria-busy={aiPending}
        >
          <FormUi
            definition={definition}
            theme={settings.theme}
            style={settings.style}
            onSubmit={(event) => event.preventDefault()}
            footer={
              <>
                {fields.length === 0 && (
                  <div className="mb-6"><AddField section="" sections={[]} onAdd={(field) => edit({ fields: [field] })} /></div>
                )}
                <button type="button" className="btn btn-primary">{t("liveForm.submit")}</button>
              </>
            }
            editor={{
              titleActions: (
                <TextEdit
                  label={t("editForm.form.edit")}
                  texts={{
                    formTitle: { label: t("editForm.form.title"), value: definition.formTitle },
                    formHeading: { label: t("editForm.form.description"), value: definition.formHeading },
                  }}
                  onSave={edit}
                />
              ),
              sectionActions: ({ title, fields: [first] }) => (
                <TextEdit
                  label={`${t("editForm.section.edit")}: ${title}`}
                  texts={{ title: { label: t("editForm.section.name"), value: title } }}
                  onSave={(values) => edit({ fields: renameSection(fields, first.fieldName, values.title) })}
                />
              ),
              sectionFooter: ({ title, fields: own }) => (
                <AddField section={title} sections={sections} onAdd={(field) => edit({ fields: addField(fields, field, own.at(-1)) })} />
              ),
              fieldActions: (field) => (
                <FieldEdit
                  field={field}
                  sections={sections}
                  onMoveUp={field === fields[0] ? undefined : () => edit({ fields: moveField(fields, field.fieldName, -1) })}
                  onMoveDown={field === fields.at(-1) ? undefined : () => edit({ fields: moveField(fields, field.fieldName, 1) })}
                  onSave={(changed) => edit({ fields: putField(fields, changed) })}
                  onDelete={() => edit({ fields: fields.filter((other) => other !== field) })}
                />
              ),
            }}
          />
        </div>
      </div>
    </div>
  );
}

type AddFieldProps = { section: string; sections: string[]; onAdd: (field: FormField) => void };

function AddField({ section, sections, onAdd }: AddFieldProps) {
  const t = useTranslations("editForm.field");
  // Each new question needs a name of its own.
  const [field, setField] = useState(() => blankField(section));

  return (
    <FieldDialog
      title={t("add")}
      submitLabel={t("addButton")}
      field={{ ...field, section }}
      sections={sections}
      onSave={(added) => {
        onAdd(added);
        setField(blankField(section));
      }}
    >
      <button
        type="button"
        aria-label={section ? `${t("add")}: ${section}` : undefined}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-base-content/30 py-2.5 text-sm opacity-80 transition-[opacity,background-color] hover:bg-base-content/5 hover:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"
      >
        <Plus aria-hidden="true" className="size-4" /> {t("add")}
      </button>
    </FieldDialog>
  );
}
