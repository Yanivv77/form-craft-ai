---
name: verify-form-craft-ai
description: Run Form Craft AI on the real Cloudflare runtime with a throwaway database and prove a change works in a browser. Use after changing pages, routes, forms, auth, AI generation, or translations, or when asked to test or screenshot the app.
---

# Verify Form Craft AI

Run everything from Linux or WSL. The scripts and OpenNext do not work reliably on native Windows. Keep the checkout out of hidden folders such as `~/.cache`: Biome skips its React rules there, so lint passes when it should fail.

## Before you start

Check `.dev.vars`. If it holds real keys, plain `pnpm preview` and `pnpm test:e2e` use the real database. Use the isolated commands below, which swap in a throwaway one. For a clean checkout, `cp .dev.vars.example .dev.vars` is enough to run the tests.

## Run the suite

```bash
pnpm typecheck && pnpm lint
pnpm test:e2e:isolated
```

## Drive it by hand

```bash
node scripts/setup-test-db.mjs   # creates a throwaway database, writes .test-db-url
node scripts/preview-e2e.mjs     # builds, then serves http://localhost:8787
```

1. It is ready when `/en` returns 200. That takes about 40 seconds.
2. Sign in without Google: `POST /api/test/seed-session` with `{"email": "me@example.com", "name": "Me"}` from the browser page.
3. Drive the app with the Playwright MCP tools (`browser_navigate`, `browser_snapshot`, `browser_click`).
4. While it is running, `pnpm exec playwright test <file>` reuses it, so reruns take seconds. Rebuild after a code change.
5. Stop the server and delete `.test-db-url`. If you leave that file, later runs keep using the old throwaway database.

## What proves each feature

| Feature | Path | Proof |
| --- | --- | --- |
| Generate | `/en`, idea box | The builder fills with fields |
| Save | Builder, preview, Save | Lands on `/en/forms/<id>` with a share link |
| Answer | `/en/f/<id>`, signed out | Thank-you message, and the response shows on the owner page |
| Change by AI | Editor, "Change the form with AI" | The form changes, a summary shows, and Undo brings the old form back |
| Long form | `/en/f/<id>` of a form with headings | One part at a time, and a refresh keeps the answers |
| Export | Owner page | The CSV holds every column, including removed fields |
| Ownership | Another user's form | 404 |
| Hebrew | `/he` | `dir="rtl"` and Hebrew text |
| Unknown address | `/dashboard` | 404 page, not a 500 |

The suite never calls Gemini. `scripts/fake-gemini.mjs` answers instead. By hand, start it first (`node scripts/fake-gemini.mjs`). After changing `lib/ai/`, generate one English and one Hebrew form with a real key.
