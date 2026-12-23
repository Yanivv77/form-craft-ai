import { getTranslations } from "next-intl/server";
import writeXlsxFile from "write-excel-file/node";
import { toFormId } from "@/lib/form-id";
import { toResponseTable } from "@/lib/response-table";
import { forms, requireOwner } from "@/lib/server";

export async function GET(_request: Request, { params }: { params: Promise<{ formId: string }> }) {
  const owner = await requireOwner();
  const id = toFormId((await params).formId);
  const form = id && (await forms().getOwned(owner, id));
  if (!form) return new Response("Not found", { status: 404 });

  const t = await getTranslations("dashboard.responses");
  const [header, ...rows] = toResponseTable(form.definition, await forms().listResponses(owner, form.id), {
    date: t("date"),
    respondent: t("respondent"),
  });
  const file = await writeXlsxFile([
    header.map((value) => ({ value, fontWeight: "bold" as const })),
    ...rows.map((row) => row.map((value) => ({ value }))),
  ]).toBuffer();

  const fileName = encodeURIComponent(`${form.definition.formTitle || "responses"}.xlsx`);
  return new Response(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename*=UTF-8''${fileName}`,
    },
  });
}
