import { expect, test } from "@playwright/test";
import { publish } from "./publish";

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

test("clicking Save twice saves one form", async ({ page }) => {
	await page.route("**/api/generate", (route) =>
		route.fulfill({ json: { form: FORM, locale: "en", usesLeft: 9 } }),
	);
	const email = `twice-${crypto.randomUUID()}@example.com`;
	await page.request.post("/api/test/seed-session", { data: { email } });
	await page.goto("/en");
	await page.getByLabel("Form idea").fill("conference");
	await page.getByTestId("generate").click();
	await page.getByTestId("to-preview").click();

	// Hold the next page back, so the time after the save lasts long enough.
	await page.route(/\/en\/forms\/[a-z0-9]+\?_rsc/, async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 1500));
		await route.continue();
	});
	const opening = page.waitForRequest(/\/en\/forms\/[a-z0-9]+\?_rsc/);
	await page.getByTestId("save-form").click();
	await opening;
	await expect(page.getByTestId("save-form")).toBeDisabled({ timeout: 1000 });
	await expect(page).toHaveURL(/\/en\/forms\/[a-z0-9]+$/);
	await page.goto("/en/forms");
	await expect(page.getByTestId("view-responses")).toHaveCount(1);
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

test("a question reworded meanwhile is asked again, not answered blindly", async ({
	page,
	browser,
}) => {
	const { owner, share } = await publish(page, {
		...FORM,
		fields: [
			{ id: "ok", label: "May we call?", type: "short_text", required: false },
			{ id: "h", type: "section", label: "More" },
			{ id: "note", label: "Notes", type: "long_text", required: false },
		],
	});
	const guest = await (await browser.newContext()).newPage();
	await guest.goto(share);
	await guest.getByLabel("May we call?").fill("Yes");
	await guest.getByRole("button", { name: "Next" }).click();
	await guest.getByLabel("Notes").fill("Hello");

	// A blank question that was added and removed again must not block saving.
	await page.goto(`${owner}/edit`);
	await page.getByLabel("Question label").first().fill("May we charge you?");
	await page.getByRole("button", { name: "Add question" }).click();
	await page.getByRole("button", { name: "Remove question" }).last().click();
	await page.getByTestId("to-preview").click();
	await page.getByTestId("save-form").click();
	await expect(page).toHaveURL(owner);

	await guest.getByRole("button", { name: "Submit" }).click();
	await expect(guest.getByRole("alert").first()).toContainText("has changed");
	await guest.reload();
	await expect(guest.getByLabel("May we charge you?")).toHaveValue("");
	await guest.getByRole("button", { name: "Next" }).click();
	await expect(guest.getByLabel("Notes")).toHaveValue("Hello");
	await guest.getByRole("button", { name: "Submit" }).click();
	await expect(guest.getByTestId("thank-you")).toBeVisible();
	await page.reload();
	await expect(page.getByTestId("responses-table")).toContainText("Hello");
	await expect(page.getByTestId("responses-table")).not.toContainText("Yes");
});

test("before the page is ready, answers cannot end up in the address", async ({
	page,
	browser,
}) => {
	const { share } = await publish(page, FORM);
	const context = await browser.newContext({ javaScriptEnabled: false });
	const guest = await context.newPage();
	await guest.goto(share);
	await guest.getByLabel("Your name").fill("Dana");
	await expect(guest.getByRole("button", { name: "Next" })).toBeDisabled();
	await guest.getByLabel("Your name").press("Enter");
	expect(new URL(guest.url()).search).toBe("");
	await expect(guest.locator("form")).toHaveAttribute("method", "post");
});

test("a second tab cannot silently undo the first", async ({ page }) => {
	const { owner } = await publish(page, FORM);
	const second = await page.context().newPage();
	await second.goto(`${owner}/edit`);
	await page.goto(`${owner}/edit`);
	await page.getByLabel("Question label").first().fill("Full name");
	await page.getByTestId("to-preview").click();
	await page.getByTestId("save-form").click();
	await expect(page).toHaveURL(owner);

	await second.getByLabel("Form title").fill("New title");
	await second.getByTestId("to-preview").click();
	await second.getByTestId("save-form").click();
	await expect(second.getByTestId("save-error")).toContainText("another tab");
	await page.reload();
	await expect(page.getByTestId("responses-table")).toHaveCount(0);
	await expect(
		page.getByRole("heading", { name: "Conference sign-up" }),
	).toBeVisible();

	await second.getByRole("button", { name: "Save mine anyway" }).click();
	await expect(second).toHaveURL(owner);
	await expect(
		second.getByRole("heading", { name: "New title" }),
	).toBeVisible();
});

test("a save that fails after signing in keeps the draft", async ({ page }) => {
	await page.goto("/en");
	await page.evaluate((form) => {
		const draft = JSON.stringify({ form, locale: "en" });
		window.localStorage.setItem("formcraft.pendingSave.v1", draft);
	}, FORM);
	const email = `fail-${crypto.randomUUID()}@example.com`;
	await page.request.post("/api/test/seed-session", { data: { email } });
	// Server actions are POSTs to the page itself, query included.
	const home = /\/en(\?.*)?$/;
	await page.route(home, (route) =>
		route.request().method() === "POST" ? route.abort() : route.continue(),
	);
	await page.goto("/en?save=1");
	await expect(page.getByTestId("save-error")).toBeVisible();
	await page.reload();
	await expect(page.getByLabel("Form title")).toHaveValue("Conference sign-up");

	await page.unroute(home);
	await page.getByTestId("to-preview").click();
	await page.getByTestId("save-form").click();
	await expect(page).toHaveURL(/\/en\/forms\/[a-z0-9]+$/);
});
