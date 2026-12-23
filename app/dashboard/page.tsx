import { getTranslations } from "next-intl/server";
import { forms, requireOwner } from "@/lib/server";
import FormListItem from "./_components/FormListItem";
import PromptComposer from "./_components/PromptComposer";

export default async function Dashboard() {
  const [t, formList] = await Promise.all([
    getTranslations("dashboard"),
    requireOwner().then((owner) => forms().list(owner)),
  ]);

  return (
    <div className="mx-auto max-w-[1200px] p-4 sm:p-8">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("formDescription")}</h1>
      <div className="mt-5 rounded-xl border border-input bg-card p-5 shadow-sm transition-colors focus-within:border-primary">
        <PromptComposer />
      </div>
      {formList.length > 0 && (
        <section aria-labelledby="my-forms" className="mt-10">
          <h2 id="my-forms" className="text-xl font-semibold">{t("myForms")}</h2>
          <div className="form-list mt-4">
            {formList.map((form) => (
              <FormListItem key={form.id} form={form} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
