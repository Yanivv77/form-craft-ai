import { z } from "zod";
import { getClientIp } from "@/lib/ai/guards";
import { getEnv } from "@/lib/cf";
import { getDb } from "@/lib/db/client";
import { responses } from "@/lib/db/schema";
import { getPublicForm } from "@/lib/forms/queries";
import { formRevision } from "@/lib/forms/revision";
import { type AnswerProblem, validateSubmission } from "@/lib/forms/validate";
import { newResponseId } from "@/lib/ids";

export type SubmitProblem =
	| "not_found"
	| "too_many"
	| "unreadable"
	| "outdated"
	| "answers";

export type SubmitReply =
	| { ok: true }
	| { error: SubmitProblem; answers?: Record<string, AnswerProblem> };

const submissionSchema = z.object({
	answers: z.record(z.string(), z.unknown()),
	/** From the page. Missing when that page was opened before this check existed. */
	revision: z.string().optional(),
});

const reply = (body: SubmitReply, status: number) =>
	Response.json(body, { status });

// Anonymous public submission. No auth — respondents are always anonymous.
export async function POST(
	request: Request,
	{ params }: { params: Promise<{ id: string }> },
): Promise<Response> {
	const { id } = await params;
	const env = getEnv();

	const { success } = await env.SUBMIT_LIMITER.limit({
		key: `${id}:${getClientIp(request)}`,
	});
	if (!success) return reply({ error: "too_many" }, 429);

	const db = getDb(env);
	const form = await getPublicForm(db, id);
	if (!form) return reply({ error: "not_found" }, 404);

	const body = submissionSchema.safeParse(
		await request.json().catch(() => null),
	);
	if (!body.success) return reply({ error: "unreadable" }, 400);
	const { answers, revision } = body.data;
	if (revision && revision !== (await formRevision(form.fields))) {
		return reply({ error: "outdated" }, 422);
	}

	const result = validateSubmission(form.fields, answers);
	if (!result.ok) {
		return reply(
			{
				error: result.outdated ? "outdated" : "answers",
				answers: result.errors,
			},
			422,
		);
	}

	await db.insert(responses).values({
		id: newResponseId(),
		formId: id,
		answers: result.answers,
	});
	return reply({ ok: true }, 201);
}
