import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { sampleForm } from "@/app/_data/Samples";
import { toSections } from "@/lib/form-definition";

const ANSWERED = ["legal_name", "main_contact", "currency"] as const;

/** A piece of the product for each step, all showing the same vendor form. */
export default function StepPreview({ step }: { step: 1 | 2 | 3 }) {
  const t = useTranslations("samples");
  const form = sampleForm("vendor", t);

  return (
    <div aria-hidden="true" className="h-48 overflow-hidden rounded-lg bg-card p-5 text-[13px] leading-6 text-foreground">
      {step === 1 && t.rich("vendor.prompt", { company: plain, contacts: plain, payment: plain, compliance: plain })}
      {step === 2 && (
        <div className="grid grid-cols-2 gap-x-6 gap-y-3">
          {toSections(form.fields).map(({ title, fields }, index) => (
            <div key={title} className="min-w-0">
              <p className="font-medium"><span className="me-2 tabular-nums text-primary">{index + 1}</span>{title}</p>
              {fields.slice(0, 2).map(({ fieldName, label }) => (
                <p key={fieldName} className="truncate text-muted-foreground">{label}</p>
              ))}
            </div>
          ))}
        </div>
      )}
      {step === 3 && (
        <table className="w-full whitespace-nowrap text-start">
          <thead>
            <tr>
              {ANSWERED.map((name) => (
                <th key={name} className="border-b pb-2 pe-3 text-start font-medium">{t(`vendor.fields.${name}`)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {([1, 2, 3] as const).map((row) => (
              <tr key={row}>
                {ANSWERED.map((name) => (
                  <td key={name} className="border-b py-1.5 pe-3 text-muted-foreground">{t(`vendor.answers.${name}${row}`)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

const plain = (chunks: ReactNode) => chunks;
