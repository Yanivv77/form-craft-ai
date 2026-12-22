import { expect, test } from "@playwright/test";

test("/ redirects to the default locale", async ({ page }) => {
	await page.goto("/");
	await expect(page).toHaveURL(/\/en\/?$/);
});

test("the homepage is the builder", async ({ page }) => {
	await page.goto("/en");
	// No marketing page — the idea box is the first thing a visitor sees.
	await expect(page.getByLabel("Form idea")).toBeVisible();
	await expect(page.getByTestId("generate")).toBeVisible();
});

for (const path of ["/en", "/he"]) {
	test(`${path} answers 200`, async ({ request }) => {
		expect((await request.get(path)).status()).toBe(200);
	});
}

for (const path of [
	"/dashboard",
	"/robots.txt",
	"/en/nonsense",
	"/en/f/nonsense",
]) {
	test(`${path} is a 404`, async ({ page }) => {
		const response = await page.goto(path);
		expect(response?.status()).toBe(404);
		await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
	});
}
