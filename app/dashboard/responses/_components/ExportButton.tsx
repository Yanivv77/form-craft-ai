import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

export default function ExportButton({ formId }: { formId: number }) {
  const t = useTranslations("dashboard.responses");
  return (
    <Button asChild variant="outline" size="sm" className="gap-2">
      <a href={`/dashboard/responses/${formId}/export`} download>
        <Download aria-hidden="true" className="size-4" /> {t("export")}
      </a>
    </Button>
  );
}
