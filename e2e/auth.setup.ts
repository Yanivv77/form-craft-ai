import { setupClerkTestingToken, clerkSetup } from "@clerk/testing/playwright";
import { expect, test } from "@playwright/test";
import { STORAGE_STATE } from "./session";

test("sign up the form owner", async ({ page }) => {
  await clerkSetup();
  await setupClerkTestingToken({ page });

  await page.goto("/sign-up");
  await page.getByLabel("Email address").fill(`owner-${Date.now()}+clerk_test@example.com`);
  await page.getByLabel("Password", { exact: true }).fill(`Fc!${crypto.randomUUID()}`);
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByLabel(/verification code/i).first().pressSequentially("424242");

  await expect(page).toHaveURL(/\/dashboard/);
  await page.context().storageState({ path: STORAGE_STATE });
});
