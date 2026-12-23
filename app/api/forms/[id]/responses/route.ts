import { getClientIp } from "@/lib/ai/guards";
import { getEnv } from "@/lib/cf";
import { getDb } from "@/lib/db/client";
import { responses } from "@/lib/db/schema";
import { getPublicForm } from "@/lib/forms/queries";
import { type AnswerProblem, validateSubmission } from "@/lib/forms/validate";
import { newResponseId } from "@/lib/ids";

export type SubmitProblem = "not_found" | "too_many" | "outdated" | "answers";

export type SubmitReply =
	| { ok: true }
	| { error: SubmitProblem; answers?: Record<string, AnswerProblem> };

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

	const body = (await request.json().catch(() => null)) as {
		answers?: unknown;
	} | null;
	const raw = body?.answers;
	const result = validateSubmission(
		form.fields,
		raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {},
	);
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
