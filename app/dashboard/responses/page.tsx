import { getTranslations } from "next-intl/server";
import { forms, requireOwner } from "@/lib/server";
import FormRow from "../_components/FormRow";
import ExportButton from "./_components/ExportButton";

export default async function Responses() {
  const [t, formList] = await Promise.all([
    getTranslations("dashboard.responses"),
    requireOwner().then((owner) => forms().list(owner)),
  ]);

  return (
    <div className="mx-auto max-w-[1200px] p-4 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("title")}</h1>
      {formList.length === 0 ? (
        <p className="mt-6 rounded-xl border bg-card px-5 py-12 text-center text-muted-foreground">{t("noResponses")}</p>
      ) : (
        <div className="form-list mt-6">
          {formList.map((form) => (
            <FormRow key={form.id} form={form} href={`/dashboard/responses/${form.id}`}>
              {form.responseCount > 0 && <ExportButton formId={form.id} />}
            </FormRow>
          ))}
        </div>
      )}
    </div>
  );
}
