"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { own, toSections, type FormDefinition } from "@/lib/form-definition";
import { answerColumns, answerText, matchLegacyAnswers, type StoredResponse } from "@/lib/response-table";

type Props = { definition: FormDefinition; responses: StoredResponse[] };

/** One row per response. A row opens the whole response, because long forms do not fit in a table. */
export default function ResponseTable({ definition, responses: stored }: Props) {
  const t = useTranslations("dashboard.responses");
  const formatDate = useDate();
  const [opened, setOpened] = useState<number>();
  const lastOpened = useRef(0);
  const rowButtons = useRef<(HTMLButtonElement | null)[]>([]);
  const responses = matchLegacyAnswers(definition, stored);
  const columns = answerColumns(definition, responses);
  const response = opened === undefined ? undefined : responses[opened];

  const open = (index: number) => {
    lastOpened.current = index;
    setOpened(index);
  };

  return (
    <>
      <div className="mt-6 overflow-x-auto rounded-xl border bg-card" tabIndex={0} role="region" aria-label={t("title")}>
        <table className="w-full border-separate border-spacing-0 whitespace-nowrap text-sm">
          <thead>
            <tr className="[&>th]:border-b [&>th]:px-4 [&>th]:py-3 [&>th]:text-start [&>th]:font-medium">
              <th scope="col" className="sticky start-0 bg-card">{t("date")}</th>
              <th scope="col">{t("respondent")}</th>
              {columns.map(({ key, label }) => (
                <th key={key} scope="col" className="typed-line max-w-60" title={label}>{label}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {responses.map((row, index) => (
              <tr
                key={row.id}
                onClick={() => open(index)}
                className="group cursor-pointer [&:last-child>td]:border-b-0 [&>td]:border-b [&>td]:px-4 [&>td]:py-3 hover:[&>td]:bg-muted"
              >
                <td className="sticky start-0 bg-card">
                  <button
                    ref={(button) => {
                      rowButtons.current[index] = button;
                    }}
                    type="button"
                    aria-label={t("open", { date: formatDate(row.date) })}
                    className="rounded-sm font-medium tabular-nums text-primary underline-offset-4 group-hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {formatDate(row.date)}
                  </button>
                </td>
                <td className={row.respondent ? "" : "text-muted-foreground"}>{row.respondent ?? t("guest")}</td>
                {columns.map(({ key }) => (
                  <td key={key} className="typed-line max-w-60">{answerText(own(row.answers, key))}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={response !== undefined} onOpenChange={(isOpen) => !isOpen && setOpened(undefined)}>
        {response && opened !== undefined && (
          <DialogContent
            // The dialog opens from any row, so it has no trigger of its own to go back to.
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              rowButtons.current[lastOpened.current]?.focus();
            }}
            className="flex max-h-[90svh] w-[92%] max-w-xl flex-col gap-0 rounded-xl p-0"
          >
            <div className="border-b px-5 py-4 pe-12 sm:px-6">
              <DialogTitle>{response.respondent ?? t("guest")}</DialogTitle>
              <DialogDescription className="mt-1.5 tabular-nums">{formatDate(response.date)}</DialogDescription>
            </div>
            <div key={response.id} className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6" tabIndex={0}>
              <Answers definition={definition} response={response} />
            </div>
            <div className="flex justify-between gap-3 border-t px-5 py-3 sm:px-6">
              <Button variant="outline" size="sm" className="gap-1.5" disabled={opened === 0} onClick={() => open(opened - 1)}>
                <ChevronLeft aria-hidden="true" className="size-4 rtl:rotate-180" /> {t("previous")}
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5" disabled={opened === responses.length - 1} onClick={() => open(opened + 1)}>
                {t("next")} <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

function Answers({ definition, response }: { definition: FormDefinition; response: StoredResponse }) {
  const t = useTranslations("dashboard.responses");
  const asked = new Set(definition.fields.map(({ fieldName }) => fieldName));
  const groups = toSections(definition.fields).map(({ title, fields }) => ({
    title,
    items: fields.map(({ fieldName: key, label }) => ({ key, label })),
  }));
  // Answers to questions the owner has deleted since.
  const others = Object.keys(response.answers).filter((key) => !asked.has(key));
  if (others.length > 0) groups.push({ title: "", items: others.map((key) => ({ key, label: key })) });

  return groups.map(({ title, items }) => (
    <section key={items[0].key} className="mb-8 last:mb-0">
      {title && <h3 dir="auto" className="mb-3 font-semibold">{title}</h3>}
      <dl className="space-y-4 text-sm">
        {items.map(({ key, label }) => {
          const answer = answerText(own(response.answers, key));
          return (
            <div key={key}>
              <dt dir="auto" className="text-muted-foreground">{label}</dt>
              <dd dir="auto" className={`mt-0.5 whitespace-pre-wrap break-words ${answer ? "" : "text-muted-foreground"}`}>
                {answer || t("noAnswer")}
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  ));
}

function useDate() {
  const format = useFormatter();
  return (date: string) => {
    const day = new Date(`${date}T00:00:00Z`);
    return Number.isNaN(day.getTime()) ? date : format.dateTime(day, { dateStyle: "medium", timeZone: "UTC" });
  };
}
