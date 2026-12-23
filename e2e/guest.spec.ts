import { expect, test } from "@playwright/test";

for (const path of ["/dashboard", "/dashboard/responses", "/dashboard/responses/1", "/dashboard/responses/1/export", "/edit-form/1"]) {
  test(`guests cannot open ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(/sign-in/);
  });
}

test("the language switcher changes text and direction, and the choice survives a reload", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /One prompt/ })).toBeVisible();
  await page.getByRole("combobox", { name: "Language" }).click();
  await page.getByRole("option", { name: "עברית" }).click();
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "he");
});

test("the hero shows the form section that belongs to each part of the prompt", async ({ page }) => {
  await page.goto("/");
  const sections = page.getByRole("group", { name: "Form sections" });
  await expect(page.getByLabel("IBAN")).toBeVisible();
  await sections.getByRole("button", { name: "Company" }).click();
  await expect(page.getByLabel("Legal company name")).toBeVisible();
  await expect(page.getByLabel("IBAN")).toBeHidden();
});

test("guests can try and reset a sample without submitting any data", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "See sample forms" }).click();
  const examples = page.locator("#examples");
  await examples.getByRole("button", { name: "Patient intake" }).click();
  await examples.getByLabel("Full name").fill("Dana Levi");
  await examples.getByLabel("Date of birth").fill("1990-04-12");
  await examples.getByLabel("Phone", { exact: true }).fill("050-1234567");
  await examples.getByRole("checkbox", { name: "I agree to share these details with the clinic" }).click();
  const posts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST" && request.url().startsWith(page.url().split("#")[0])) {
      posts.push(request.url());
    }
  });
  await examples.getByRole("button", { name: "Submit sample" }).click();
  await expect(page.getByText("Thanks for trying it. We didn't save your answer.")).toBeVisible();
  await examples.getByRole("button", { name: "Try again" }).click();
  await expect(examples.getByLabel("Full name")).toHaveValue("");
  expect(posts).toEqual([]);
});

test("an unknown language falls back to English", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "language", value: "../../package", url: baseURL! }]);
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});

for (const id of ["999999", "abc", "99999999999"]) {
  test(`form ${id} is a 404`, async ({ page }) => {
    expect((await page.goto(`/aiform/${id}`))?.status()).toBe(404);
  });
}
