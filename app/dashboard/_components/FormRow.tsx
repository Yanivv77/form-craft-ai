import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import FormThumbnail from "@/app/_components/FormThumbnail";
import { toSections } from "@/lib/form-definition";
import type { SavedForm } from "@/lib/forms";

type Props = { form: SavedForm & { responseCount: number }; href: string; children: ReactNode };

/** One form in a list. Goes inside a `form-list`. The whole row is a link, and `children` are its actions. */
export default function FormRow({ form, href, children }: Props) {
  const t = useTranslations("dashboard");
  const { formTitle, formHeading, fields } = form.definition;
  const sectionCount = toSections(fields).filter(({ title }) => title).length;

  return (
    <article
      aria-label={formTitle}
      className="relative flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-2.5 transition-colors hover:bg-muted/60 lg:flex-nowrap lg:gap-x-6"
    >
      <FormThumbnail form={form} />
      <div className="min-w-0 flex-1 basis-[calc(100%-6rem)] lg:basis-0">
        <h3 dir="auto" className="typed-line font-medium">
          <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:rounded-xl focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-ring">
            {formTitle}
          </Link>
        </h3>
        <p dir="auto" className="typed-line text-sm text-muted-foreground">{formHeading}</p>
      </div>
      <dl className="flex flex-col gap-x-6 text-sm tabular-nums sm:flex-row">
        <div className="lg:w-28">
          <dt className="sr-only">{t("questionsLabel")}</dt>
          <dd>{t("questions", { count: fields.length })}</dd>
          {sectionCount > 0 && <dd className="hidden text-[13px] text-muted-foreground sm:block">{t("sections", { count: sectionCount })}</dd>}
        </div>
        <div className="lg:w-28">
          <dt className="sr-only">{t("myResponses")}</dt>
          <dd className={form.responseCount > 0 ? "font-medium" : "text-muted-foreground"}>
            {t("responses.count", { count: form.responseCount })}
          </dd>
        </div>
      </dl>
      <div className="relative ms-auto flex items-center justify-end gap-1 lg:min-w-24">{children}</div>
    </article>
  );
}
