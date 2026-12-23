import { expect, type Page } from "@playwright/test";

/** Saves a form as a new owner and returns its owner page and public link. */
export async function publish(page: Page, form: unknown, locale = "en") {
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
