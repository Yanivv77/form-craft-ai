---
name: verify-formcraft
description: Launch FormCraftAI locally and prove a change works in a real browser. Use after changing pages, server actions, form rendering, auth, or translations, or when asked to test, screenshot, or check the app.
---

# Verify FormCraftAI

The local stack uses an in-memory Postgres and a fake Gemini, so nothing you do here reaches production data. Clerk is real, but uses development keys.

## Run the suite

```bash
npm run test:e2e                                          # everything
npx playwright test --project=chromium --no-deps guest    # no sign-in needed
```

Playwright starts the stack on port 3100, or reuses one that is already running. If a test fails, open the screenshot and trace it names under `test-results/`.

## Drive it by hand

1. Start `npm run dev:local -- 3100` in the background.
2. It is ready when `curl -s -o /dev/null -w "%{http_code}" localhost:3100` prints `200`. A `500` that mentions Clerk means `.env.local` has no Clerk keys.
3. Use the Playwright MCP tools (`browser_navigate`, `browser_snapshot`, `browser_click`). Pick elements by role and label from the snapshot.
4. To get an owner account, open `/sign-up` with an email like `me+clerk_test@example.com`. The verification code is always `424242`.
5. Stop the process you started. Its data goes with it.

Only one stack can run at a time, because the test services use fixed ports 54329 and 54330.

## What proves each feature

| Feature | Path | Proof |
| --- | --- | --- |
| Create | `/dashboard`, "+ Create Form" | Lands on `/edit-form/<id>` with the "Yoga retreat" form |
| Edit | `/edit-form/<id>` | The change is still there after a reload |
| Answer | `/aiform/<id>`, signed out | A success message, and the count on `/dashboard/responses` goes up |
| Export | `/dashboard/responses` | The `.xlsx` holds the field labels and the submitted answers |
| Delete | `/dashboard` | The card is gone and `/aiform/<id>` returns 404 |
| Hebrew | Language menu | `<html dir="rtl">`, and no English text or raw translation keys |

Check that a guest is still redirected to `/sign-in` after any change to auth. Check a narrow window after any layout change.

The fake Gemini ignores the prompt. A change to `lib/generate-form.ts` also needs one run of `npm run dev` with a real `GEMINI_API_KEY`.
