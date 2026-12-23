import { readFile } from "node:fs/promises";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { generatedForm } from "./fixtures";
import { STORAGE_STATE } from "./session";

test.use({ storageState: STORAGE_STATE });

// One owner makes every form in this file, and an account gets ten forms and ten AI uses.
async function createForm(page: Page): Promise<string> {
  await page.goto("/dashboard");
  await page.getByRole("textbox").fill("A sign-up form for a yoga retreat");
  await page.getByRole("button", { name: "Create form" }).click();
  await page.waitForURL(/\/edit-form\/\d+/);
  return page.url().split("/").pop()!;
}

/** A new context starts with the owner's login unless it is told otherwise. */
async function openGuestPage(browser: Browser): Promise<Page> {
  return (await browser.newContext({ storageState: { cookies: [], origins: [] } })).newPage();
}

/** Runs a change in the editor and waits until the server has answered. */
async function save(page: Page, change: () => Promise<void>) {
  const answered = page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/edit-form/"));
  await change();
  expect((await answered).ok()).toBe(true);
}

async function fillFirstSection(page: Page) {
  await page.getByLabel("Full name").fill("Dana Levi");
  await page.getByLabel("Email").fill("dana@example.com");
  await page.getByRole("button", { name: "Next", exact: true }).click();
}

async function fillLastSection(page: Page) {
  await page.getByLabel("Room").click();
  await page.getByRole("option", { name: "Private" }).click();
  await page.getByRole("radio", { name: "Advanced" }).click();
  await page.getByRole("checkbox", { name: "Breakfast" }).click();
  await page.getByRole("checkbox", { name: "Dinner" }).click();
  await page.getByRole("checkbox", { name: "Breakfast" }).click();
}

test("create, edit, publish, answer, export and delete a form", async ({ page, browser }) => {
  const id = await createForm(page);
  await expect(page.getByRole("heading", { name: generatedForm.formTitle })).toBeVisible();

  await page.getByRole("button", { name: "Edit question: Notes" }).click();
  await page.getByLabel("Question", { exact: true }).fill("Allergies");
  await save(page, () => page.getByRole("button", { name: "Update" }).click());
  await page.getByRole("combobox", { name: "Themes" }).click();
  await save(page, () => page.getByRole("option", { name: "dracula" }).click());
  await save(page, () => page.getByRole("button", { name: "retro" }).click());
  await expect(page.locator("form[data-theme]")).toHaveCSS("box-shadow", /5px 5px 0px/);

  await page.reload();
  await expect(page.locator("form[data-theme]").getByText("Allergies")).toBeVisible();
  await expect(page.locator("form[data-theme]")).toHaveAttribute("data-theme", "dracula");
  await expect(page.locator("form[data-theme]")).toHaveCSS("box-shadow", /5px 5px 0px/);

  const guest = await openGuestPage(browser);
  await guest.goto(`/aiform/${id}`);
  await expect(guest).toHaveTitle("Yoga retreat");
  await expect(guest.getByText("Section 1 of 2")).toBeVisible();
  await expect(guest.getByLabel("Allergies")).toBeHidden();
  await expect(guest.locator("form[data-theme]")).toHaveCSS("box-shadow", /5px 5px 0px/);
  await expect(guest.locator("form[data-theme]")).not.toHaveCSS("background-color", "rgb(255, 255, 255)");
  await fillFirstSection(guest);
  await expect(guest.getByRole("region", { name: "Your stay" }).getByLabel("Allergies")).toBeVisible();
  await fillLastSection(guest);
  await guest.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(guest.getByRole("heading", { name: "Thank you" })).toBeVisible();
  await guest.getByRole("button", { name: "Send another response" }).click();
  await expect(guest.getByLabel("Full name")).toHaveValue("");

  await page.goto("/dashboard/responses");
  const card = page.locator("article").filter({ has: page.locator(`a[href="/dashboard/responses/${id}/export"]`) });
  await expect(card.getByText("1 response", { exact: true })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), card.getByRole("link", { name: "Export" }).click()]);
  expect(download.suggestedFilename()).toBe("Yoga retreat.xlsx");
  expect((await readFile(await download.path())).subarray(0, 2).toString()).toBe("PK");

  await card.getByRole("link", { name: generatedForm.formTitle }).click();
  await page.getByRole("button", { name: /^Open the response from/ }).click();
  const response = page.getByRole("dialog", { name: "Guest" });
  await expect(response.getByText("Dana Levi")).toBeVisible();
  await expect(response.getByText("Dinner", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: /^Open the response from/ })).toBeFocused();

  await page.goto("/dashboard");
  await page.locator("article").filter({ has: page.locator(`a[href="/edit-form/${id}"]`) }).getByRole("button", { name: "Delete" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("Form deleted")).toBeVisible();
  await expect(page.locator(`a[href="/edit-form/${id}"]`)).toHaveCount(0);
  expect((await guest.goto(`/aiform/${id}`))?.status()).toBe(404);
});

test("a form that requires sign-in does not let guests submit", async ({ page, browser }) => {
  const id = await createForm(page);
  await save(page, () => page.getByRole("checkbox", { name: "Require sign-in to submit this form" }).click());

  const guest = await openGuestPage(browser);
  await guest.goto(`/aiform/${id}`);
  await fillFirstSection(guest);
  await expect(guest.getByRole("button", { name: "Sign in to submit" })).toBeVisible();
  await expect(guest.getByRole("button", { name: "Submit", exact: true })).toHaveCount(0);
});

test("an empty description is refused", async ({ page }) => {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "Create form" }).click();
  await expect(page.getByText("Describe the form you want to create.")).toBeVisible();
});

test("a starter prompt fills the prompt box and can be sent from any dashboard page", async ({ page }) => {
  await page.goto("/dashboard/responses");
  await page.getByRole("button", { name: "Create form" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Patient intake" }).click();
  await expect(dialog.getByRole("textbox")).toHaveValue(/emergency contact/);
  await dialog.getByRole("button", { name: "Create form" }).click();
  await expect(page).toHaveURL(/\/edit-form\/\d+/);
});

test("the outline scrolls the form to the chosen question", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 420 });
  await createForm(page);
  const notes = page.locator("form[data-theme]").getByRole("textbox", { name: "Notes" });
  await expect(notes).not.toBeInViewport();
  await page.getByRole("navigation", { name: "Questions" }).getByRole("button", { name: "Notes" }).click();
  await expect(notes).toBeInViewport();
});

test("questions can be added, moved and changed, and sections renamed", async ({ page }) => {
  await createForm(page);
  const form = page.locator("form[data-theme]");
  const outline = page.getByRole("navigation", { name: "Questions" });
  const dialog = page.getByRole("dialog");

  await form.getByRole("button", { name: "Add question: Your details" }).click();
  await dialog.getByRole("button", { name: "Add" }).click();
  await expect(dialog.getByText("Write the question.")).toBeVisible();
  await dialog.getByLabel("Question", { exact: true }).fill("Diet");
  await dialog.getByRole("combobox", { name: "Answer type" }).click();
  await page.getByRole("option", { name: "One choice" }).click();
  await dialog.getByRole("button", { name: "Add" }).click();
  await expect(dialog.getByText("Add at least one option.")).toBeVisible();
  await dialog.getByLabel("Options, one per line").fill("Vegan\nNone");
  await save(page, () => dialog.getByRole("button", { name: "Add" }).click());

  await save(page, () => form.getByRole("button", { name: "Move up: Diet" }).click());
  await form.getByRole("button", { name: "Rename section: Your details" }).click();
  await page.getByLabel("Section name").fill("About you");
  await save(page, () => page.getByRole("button", { name: "Update" }).click());

  await page.reload();
  await expect(form.getByRole("region", { name: "About you" }).getByRole("radio", { name: "Vegan" })).toBeVisible();
  await expect(outline.getByRole("button")).toHaveText(["Full name", "Diet", "Email", "Room", "Level", "Meals", "Notes"]);
});

test("a described change is made by AI, stored, counted, and can be undone", async ({ page }) => {
  const id = await createForm(page);
  const outline = page.getByRole("navigation", { name: "Questions" });
  const uses = page.getByText(/of 10 AI uses left/);
  const before = parseInt(await uses.innerText());

  await page.getByRole("textbox", { name: "What should change?" }).fill("Add a section for bank details");
  await page.getByRole("button", { name: "Apply change" }).click();
  await expect(outline.getByRole("button", { name: "IBAN" })).toBeVisible();
  await expect(uses).toHaveText(`${before - 1} of 10 AI uses left`);


  // A second tab shows what the server stored. Other tests spend uses of the same account, so its count may be lower.
  const stored = await page.context().newPage();
  await stored.goto(`/edit-form/${id}`);
  await expect(stored.getByRole("navigation", { name: "Questions" }).getByRole("button", { name: "IBAN" })).toBeVisible();
  expect(parseInt(await stored.getByText(/of 10 AI uses left/).innerText())).toBeLessThan(before);

  await save(page, () => page.getByRole("button", { name: "Undo AI change" }).click());
  await page.reload();
  await expect(outline.getByRole("button", { name: "Notes" })).toBeVisible();
  await expect(outline.getByRole("button", { name: "IBAN" })).toHaveCount(0);
});

test("an edit that could not be saved can be retried, and never overwrites another tab", async ({ page }) => {
  const id = await createForm(page);
  const outline = page.getByRole("navigation", { name: "Questions" });
  const rename = async (tab: Page, label: string) => {
    await tab.getByRole("button", { name: /^Edit question: / }).last().click();
    await tab.getByLabel("Question", { exact: true }).fill(label);
    await tab.getByRole("button", { name: "Update" }).click();
  };

  await page.route("**/edit-form/**", (route) => route.abort());
  await rename(page, "Allergies");
  await expect(page.getByText("Your last changes aren't saved.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Apply change" })).toBeDisabled();
  await page.unroute("**/edit-form/**");
  await save(page, () => page.getByRole("button", { name: "Try again" }).click());
  await expect(page.getByText("Your last changes aren't saved.")).toHaveCount(0);

  const other = await page.context().newPage();
  await other.goto(`/edit-form/${id}`);
  await expect(other.getByRole("navigation", { name: "Questions" }).getByRole("button", { name: "Allergies" })).toBeVisible();
  await save(other, () => rename(other, "Diet"));
  await rename(page, "Old tab");
  await expect(page.getByText(/changed somewhere else/)).toBeVisible();
  await page.getByRole("button", { name: "Reload" }).click();
  await expect(outline.getByRole("button", { name: "Diet" })).toBeVisible();

  // The server stores the first edit but its reply is lost, while a second edit waits.
  let loseReply = () => {};
  const secondEditMade = new Promise<void>((resolve) => (loseReply = resolve));
  await page.route("**/edit-form/**", async (route) => {
    await route.fetch();
    await secondEditMade;
    await route.abort();
  });
  await rename(page, "Stored, reply lost");
  await rename(page, "Second edit");
  loseReply();
  await expect(page.getByText("Your last changes aren't saved.")).toBeVisible();
  await page.unroute("**/edit-form/**");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("Your last changes aren't saved.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Apply change" })).toBeEnabled();
  await page.reload();
  await expect(outline.getByRole("button", { name: "Second edit" })).toBeVisible();
});

test("a respondent keeps their answers after a refresh and is shown what is missing", async ({ page, browser }) => {
  const id = await createForm(page);
  await page.getByRole("button", { name: "Edit question: Meals" }).click();
  await page.getByRole("checkbox", { name: "Required" }).click();
  await save(page, () => page.getByRole("button", { name: "Update" }).click());

  const guest = await openGuestPage(browser);
  await guest.goto(`/aiform/${id}`);
  await guest.getByLabel("Email").fill("not an email");
  await guest.getByRole("button", { name: "Next", exact: true }).click();
  await expect(guest.getByLabel("Full name")).toBeFocused();
  await expect(guest.getByLabel("Full name")).toHaveAccessibleDescription("This question needs an answer.");
  await expect(guest.getByLabel("Email")).toHaveAccessibleDescription(/right format/);
  await fillFirstSection(guest);

  await guest.getByLabel("Room").click();
  await guest.getByRole("option", { name: "Private" }).click();
  await guest.getByRole("radio", { name: "Advanced" }).click();
  await guest.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(guest.getByRole("group", { name: "Meals" })).toHaveAccessibleDescription("This question needs an answer.");
  await expect(guest.getByRole("checkbox", { name: "Breakfast" })).toBeFocused();
  await guest.getByRole("checkbox", { name: "Dinner" }).click();
  await expect(guest.getByText("This question needs an answer.")).toHaveCount(0);

  await guest.reload();
  await expect(guest.getByText("Section 2 of 2")).toBeVisible();
  await expect(guest.getByLabel("Room")).toHaveText("Private");
  await expect(guest.getByRole("radio", { name: "Advanced" })).toBeChecked();
  await expect(guest.getByRole("checkbox", { name: "Dinner" })).toBeChecked();

  // Typed into the server's version of the page, before the scripts load and bring back the draft.
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await guest.route(/\/_next\/static\/.*\.js/, async (route) => {
    await held;
    await route.continue();
  });
  await guest.reload({ waitUntil: "commit" });
  await guest.getByLabel("Email").fill("early@example.com");
  release();
  await expect(guest.getByText("Section 2 of 2")).toBeVisible();
  await guest.getByRole("button", { name: "Back" }).click();
  await expect(guest.getByLabel("Email")).toHaveValue("early@example.com");
  await expect(guest.getByLabel("Full name")).toHaveValue("Dana Levi");
  await guest.getByRole("button", { name: "Next", exact: true }).click();
  await guest.getByRole("button", { name: "Submit", exact: true }).click();
  await expect(guest.getByRole("heading", { name: "Thank you" })).toBeVisible();
});
