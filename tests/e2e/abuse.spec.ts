import { expect, type Page, test } from "@playwright/test";
import { publish } from "./publish";

// Serial: these share the per-day usage counters, so they must not run in parallel.
test.describe.configure({ mode: "serial" });

const CACHED_FORM = {
	title: "Cached Survey",
	description: "from cache",
	fields: [
		{ id: "c1", label: "Cached question", type: "short_text", required: false },
	],
};

async function seedAbuse(page: Page, body: unknown) {
	const res = await page.request.post("/api/test/seed-abuse", { data: body });
	expect(res.ok(), `seed-abuse failed: ${res.status()}`).toBeTruthy();
}

const resetGlobal = (page: Page) =>
	seedAbuse(page, { usage: [{ scope: "global", key: "all", count: 0 }] });

test("anonymous per-IP limit returns 429 and prompts sign-in", async ({
	page,
}) => {
	await resetGlobal(page);
	await seedAbuse(page, { usage: [{ scope: "ip", count: 3 }] });

	const res = await page.request.post("/api/generate", {
		data: { prompt: "a one-off prompt for the ip limit" },
	});
	expect(res.status()).toBe(429);
	expect(await res.json()).toEqual({ error: "guest_limit" });
});

test("the daily budget brake returns 429", async ({ page }) => {
	await seedAbuse(page, {
		usage: [{ scope: "global", key: "all", count: 500 }],
	});

	const res = await page.request.post("/api/generate", {
		data: { prompt: "a one-off prompt for the budget brake" },
	});
	expect(res.status()).toBe(429);
	expect(await res.json()).toEqual({ error: "budget" });
});

test("an identical prompt is served from cache, no Gemini call", async ({
	page,
}) => {
	await resetGlobal(page);
	await seedAbuse(page, {
		cache: { prompt: "  Cached   IDEA for the test  ", formDef: CACHED_FORM },
	});

	// Different spacing/case → same normalized hash → cache hit.
	const res = await page.request.post("/api/generate", {
		data: { prompt: "cached idea FOR the test" },
	});
	expect(res.status()).toBe(200);
	const body = await res.json();
	expect(body.cached).toBe(true);
	expect(body.form.title).toBe("Cached Survey");
});

test("an over-long prompt is rejected with a friendly message", async ({
	page,
}) => {
	const res = await page.request.post("/api/generate", {
		data: { prompt: "x".repeat(2001) },
	});
	expect(res.status()).toBe(400);
	expect((await res.json()).error).toBe("prompt_too_long");
});

test("the builder prompts sign-in past the anonymous limit", async ({
	page,
}) => {
	await resetGlobal(page);
	await seedAbuse(page, { usage: [{ scope: "ip", count: 3 }] });

	await page.goto("/en");
	await page.getByLabel("Form idea").fill("anything at all");
	await page.getByTestId("generate").click();

	await expect(page.getByTestId("gen-error")).toContainText(
		"Sign in to keep going",
	);
	await expect(page.getByTestId("gen-signin")).toBeVisible();
});

test.describe("AI uses of an account", () => {
	const usesLeft = (page: Page) => page.getByTestId("ai-uses-left");
	const generate = (page: Page, data: unknown) =>
		page.request.post("/api/generate", { data });
	let email: string;

	// A new account per test, because its uses never come back.
	test.beforeEach(async ({ page }) => {
		await resetGlobal(page);
		email = `ai-${crypto.randomUUID()}@example.com`;
		await page.request.post("/api/test/seed-session", { data: { email } });
	});

	test("a long form is drafted in parts, then changed and restored", async ({
		page,
	}) => {
		await page.goto("/en");
		await expect(usesLeft(page)).toHaveText("10 of 10 AI uses left");
		await page.getByLabel("Form idea").fill(`a big event form ${email}`);
		await page.getByTestId("generate").click();

		const sections = page.getByLabel("Section title", { exact: true });
		await expect(sections).toHaveCount(3);
		await expect(sections.nth(1)).toHaveValue("Your visit");
		const questions = page.getByLabel("Question label");
		// The model also asked for a password. That one never arrives.
		await expect(questions).toHaveCount(9);
		await expect(usesLeft(page)).toHaveText("9 of 10 AI uses left");

		await page.getByLabel("Change the form with AI").fill("ask about food");
		await page.getByTestId("ai-edit-apply").click();
		await expect(page.getByTestId("ai-edit-summary")).toHaveText(
			/^Done\. Questions added: 2, changed: 1, removed: 2\.\s*$/,
		);
		await expect(questions.first()).toHaveValue("Full legal name");
		await expect(questions.last()).toHaveValue("What can't you eat?");
		await expect(usesLeft(page)).toHaveText("8 of 10 AI uses left");

		await page.getByRole("button", { name: "Undo" }).click();
		await expect(questions.first()).toHaveValue("Question 1");
		await expect(questions.last()).toHaveValue("Question 9");
		await expect(page.getByTestId("ai-edit-summary")).toHaveCount(0);
	});

	test("a failed call costs nothing, the eleventh use is refused", async ({
		page,
	}) => {
		expect((await generate(page, { prompt: `[fail] ${email}` })).status()).toBe(
			502,
		);
		for (let i = 1; i <= 10; i++) {
			const res = await generate(page, { prompt: `form ${i} for ${email}` });
			expect(await res.json()).toMatchObject({ usesLeft: 10 - i });
		}
		const refused = await generate(page, { prompt: `one more for ${email}` });
		expect(refused.status()).toBe(429);
		expect(await refused.json()).toEqual({ error: "user_limit" });
		// Not even an idea that is already in the cache.
		const known = await generate(page, { prompt: `form 1 for ${email}` });
		expect(known.status()).toBe(429);

		await page.goto("/en");
		await expect(usesLeft(page)).toContainText("You've used all 10");
		await page.getByLabel("Form idea").fill("anything");
		await expect(page.getByTestId("generate")).toBeDisabled();
		// Building by hand still works.
		await page
			.getByRole("button", { name: "or build it from scratch" })
			.click();
		await page.getByRole("button", { name: "Add question" }).click();
		await expect(page.getByLabel("Question label")).toBeFocused();
	});

	test("requests at the same moment cannot share the last use", async ({
		page,
	}) => {
		for (let i = 1; i <= 9; i++) {
			await generate(page, { prompt: `form ${i} for ${email}` });
		}
		const replies = await Promise.all(
			["a", "b", "c", "d"].map((x) =>
				generate(page, { prompt: `${x} at once for ${email}` }),
			),
		);
		const statuses = replies.map((res) => res.status()).sort();
		expect(statuses).toEqual([200, 429, 429, 429]);
	});
});

test("an AI change to a saved form keeps the answers in place", async ({
	page,
}) => {
	await resetGlobal(page);
	const { owner, share } = await publish(page, {
		title: "Saved form",
		description: "",
		fields: ["Name", "Age", "Last one"].map((label, i) => ({
			id: `q${i}`,
			label,
			type: "short_text",
			required: false,
		})),
	});
	const id = share.split("/").pop();
	const sent = await page.request.post(`/api/forms/${id}/responses`, {
		data: { answers: { q0: "Sam", q1: "30", q2: "Gone" } },
	});
	expect(sent.status()).toBe(201);

	// The stand-in renames the first question, drops the last, and adds one. A
	// renamed question may be another one, so the old answers stay where they were.
	await page.unroute("**/api/generate");
	await page.goto(`${owner}/edit`);
	await page.getByLabel("Change the form with AI").fill("ask about food");
	await page.getByTestId("ai-edit-apply").click();
	await expect(page.getByTestId("ai-edit-summary")).toBeVisible();
	await page.getByTestId("to-preview").click();
	await page.getByTestId("save-form").click();
	await expect(page).toHaveURL(owner);
	const csv = await (await page.request.get(`/api/forms/${id}/export`)).text();
	const [head, row] = csv.replace("\uFEFF", "").split("\r\n");
	expect(head).toBe(
		"Submitted (UTC),Full legal name,Age,What can't you eat?,Name (removed),Last one (removed)",
	);
	expect(row).toMatch(/,,30,,Sam,Gone$/);
});

test("one address cannot flood a form with submissions", async ({ page }) => {
	const id = crypto.randomUUID();
	const replies = await Promise.all(
		// Enough to pass the limit even if the minute turns halfway.
		Array.from({ length: 130 }, () =>
			page.request.post(`/api/forms/${id}/responses`, {
				data: { answers: {} },
			}),
		),
	);
	const statuses = new Set(replies.map((res) => res.status()));
	expect([...statuses].sort()).toEqual([404, 429]);
	// Other forms are not affected.
	const other = await page.request.post(
		`/api/forms/${crypto.randomUUID()}/responses`,
		{ data: { answers: {} } },
	);
	expect(other.status()).toBe(404);
});
