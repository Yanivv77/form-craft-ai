import { notFound } from "next/navigation";
import { toFormId } from "@/lib/form-id";
import { forms, requireAccountId, requireOwner } from "@/lib/server";
import FormEditor from "../_components/FormEditor";

export default async function EditFormPage({ params }: { params: Promise<{ formId: string }> }) {
  const owner = await requireOwner();
  const id = toFormId((await params).formId);
  const form = id && (await forms().getOwned(owner, id));
  if (!form) notFound();

  return <FormEditor form={form} aiUsesLeft={await forms().aiUsesLeft(await requireAccountId())} />;
}
