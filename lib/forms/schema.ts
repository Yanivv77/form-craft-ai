import { z } from "zod";
import { FIELD_TYPES } from "@/lib/forms/types";

export const MAX_QUESTIONS = 40;
/** Questions and headings together. */
export const MAX_ITEMS = 80;
export const MAX_OPTIONS = 20;

const label = z.string().trim().min(1);

export const fieldSchema = z.object({
	id: z.string().min(1),
	label,
	type: z.enum(FIELD_TYPES),
	required: z.boolean(),
	placeholder: z.string().optional(),
	options: z.array(z.string()).max(MAX_OPTIONS).optional(),
	hidden: z.boolean().optional(),
});

export const sectionSchema = z.object({
	id: z.string().min(1),
	type: z.literal("section"),
	label,
});

export const formDefSchema = z.object({
	title: z.string().trim().min(1),
	description: z.string(),
	fields: z
		.array(z.discriminatedUnion("type", [fieldSchema, sectionSchema]))
		.max(MAX_ITEMS),
});
