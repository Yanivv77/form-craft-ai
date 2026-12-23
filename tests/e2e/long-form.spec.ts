import { expect, type Page, test } from "@playwright/test";

const FORM = {
	title: "Conference sign-up",
	description: "Takes five minutes",
	fields: [
		{ id: "h1", type: "section", label: "About you" },
		{ id: "name", label: "Your name", type: "short_text", required: true },
		{ id: "mail", label: "Email", type: "email", required: true },
		{ id: "h2", type: "section", label: "Your visit" },
		{
			id: "days",
			label: "Which days?",
			type: "checkbox",
			required: true,
			options: ["Monday", "Tuesday"],
		},
		{ id: "note", label: "Notes", type: "long_text", required: false },
	],
};

/** Saves a form as a new owner and returns its owner page and public link. */
async function publish(page: Page, form: unknown, locale = "en") {
	await page.route("**/api/generate", (route) =>
		route.fulfill({ json: { form, locale, usesLeft: 9 } }),
	);
	const email = `long-${crypto.randomUUID()}@example.com`;
	await page.request.post("/api/test/seed-session", { data: { email } });
	await page.goto("/en");
	await page.getByLabel("Form idea").fill("conference");
	await page.getByTestId("generate").click();
	await page.getByTestId("to-preview").click();
	await page.getByTestId("save-form").click();
	await expect(page).toHaveURL(/\/en\/forms\/[a-z0-9]+$/);
	const owner = page.url();
	const share = await page.getByTestId("share-link").getAttribute("href");
	return { owner, share: share as string };
}

test("a long form goes part by part and survives a refresh", async ({
	page,
}) => {
	const { owner, share } = await publish(page, FORM);
	await page.goto(share);
	await expect(page).toHaveTitle("Conference sign-up");
	await expect(page.getByTestId("form-step")).toHaveText("Part 1 of 2");

	// Only this part's problems show, and the cursor goes to the first.
	await page.getByRole("button", { name: "Next" }).click();
	await expect(page.getByTestId("answer-problem")).toHaveCount(2);
	await expect(page.getByLabel("Your name")).toBeFocused();
	await page.getByLabel("Your name").fill("Dana");
	await page.getByLabel("Email").fill("dana@");
	await page.getByRole("button", { name: "Next" }).click();
	await expect(page.getByText("Enter a valid email address.")).toBeVisible();
	await expect(page.getByLabel("Email")).toBeFocused();
	await page.getByLabel("Email").fill("dana@example.com");
	await page.getByRole("button", { name: "Next" }).click();

	await expect(page.getByRole("heading", { name: "Your visit" })).toBeFocused();
	await page.getByLabel("Notes").fill("Vegan ");
	await page.reload();
	await expect(page.getByTestId("form-step")).toHaveText("Part 2 of 2");
	await expect(page.getByLabel("Notes")).toHaveValue("Vegan ");

	await page.getByRole("button", { name: "Submit" }).click();
	await expect(page.getByText("This field is required.")).toBeVisible();
	await expect(page.getByLabel("Monday")).toBeFocused();
	await page.getByLabel("Tuesday").check();
	await page.getByRole("button", { name: "Back" }).click();
	await expect(page.getByLabel("Your name")).toHaveValue("Dana");
	await page.getByRole("button", { name: "Next" }).click();
	await page.getByRole("button", { name: "Submit" }).click();
	await expect(page.getByTestId("thank-you")).toBeVisible();

	// The next visit starts empty.
	await page.goto(share);
	await expect(page.getByTestId("form-step")).toHaveText("Part 1 of 2");
	await expect(page.getByLabel("Your name")).toHaveValue("");
	await page.goto(owner);
	await expect(page.getByTestId("responses-table")).toContainText("Tuesday");
	// On a phone the table scrolls, not the page.
	await page.setViewportSize({ width: 390, height: 844 });
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(390);
});

test("a Hebrew form explains problems in Hebrew", async ({ page }) => {
	const form = {
		title: "הרשמה",
		description: "",
		fields: [{ id: "n", label: "שם", type: "short_text", required: true }],
	};
	const { share } = await publish(page, form, "he");
	await page.goto(share);
	await page.getByRole("button", { name: "שליחה" }).click();
	await expect(page.getByTestId("answer-problem")).toHaveText("זהו שדה חובה.");
	await expect(page.getByLabel("שם")).toBeFocused();
});

test("a full form can swap one question for another", async ({ page }) => {
	const fields = Array.from({ length: 40 }, (_, i) => ({
		id: `q${i}`,
		label: `Question ${i}`,
		type: "short_text",
		required: false,
	}));
	const { owner } = await publish(page, { ...FORM, fields });
	await page.goto(`${owner}/edit`);
	await expect(
		page.getByRole("button", { name: "Add question" }),
	).toBeDisabled();
	const cards = page.getByTestId("field-list").locator("> div");
	await cards.nth(5).getByRole("button", { name: "Remove question" }).click();
	await cards
		.nth(0)
		.getByRole("button", { name: "Add a question below" })
		.click();
	await expect(page.getByLabel("Question label").nth(1)).toBeFocused();
	await page.keyboard.type("The new one");
	await page.getByTestId("to-preview").click();
	await page.getByTestId("save-form").click();
	await expect(page).toHaveURL(owner);
	await page.goto(`${owner}/edit`);
	await expect(page.getByLabel("Question label").nth(1)).toHaveValue(
		"The new one",
	);
	await expect(page.getByLabel("Question label")).toHaveCount(40);
});

test("headings can be added and moved, and passwords are refused", async ({
	page,
}) => {
	const { owner, share } = await publish(page, {
		...FORM,
		fields: [
			{ id: "a", label: "First", type: "short_text", required: false },
			{ id: "b", label: "Second", type: "short_text", required: false },
		],
	});
	await page.goto(`${owner}/edit`);
	await page.getByRole("button", { name: "Add section" }).click();
	await expect(page.getByLabel("Section title", { exact: true })).toBeFocused();
	await page.keyboard.type("Part two");
	const cards = page.getByTestId("field-list").locator("> div");
	await cards.nth(2).getByRole("button", { name: "Move up" }).click();
	await page.getByLabel("Question label").first().fill("Your password");
	await expect(page.getByRole("alert").first()).toContainText("passwords");
	await page.getByTestId("to-preview").click();
	await page.getByTestId("save-form").click();
	await expect(page.getByTestId("save-error")).toContainText("password");

	await page.getByRole("button", { name: "Back to edit" }).click();
	await page.getByLabel("Question label").first().fill("First");
	await page.getByTestId("to-preview").click();
	await page.getByTestId("save-form").click();
	await expect(page).toHaveURL(owner);
	await page.goto(share);
	await page.getByRole("button", { name: "Next" }).click();
	await expect(page.getByRole("heading", { name: "Part two" })).toBeVisible();
	await expect(page.getByLabel("Second")).toBeVisible();
});
