import { z } from "zod";

const POSTGRES_INTEGER_MAX = 2_147_483_647;
const formId = z.coerce.number().int().positive().max(POSTGRES_INTEGER_MAX);

export const toFormId = (raw: string): number | undefined => formId.safeParse(raw).data;
