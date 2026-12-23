# FormCraftAI

Users describe a form, Gemini drafts it, they edit it, share a public link, and export the responses.
Next.js App Router, Clerk, Drizzle on Postgres, next-intl (English and Hebrew), Tailwind 3 with shadcn/ui.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev:local` | Runs the app with an in-memory Postgres and a fake Gemini. Needs only Clerk keys in `.env.local` |
| `npm run dev` | Runs the app against the services in `.env.local` |
| `npm run lint`, `npm run typecheck`, `npm test` | Fast checks. Run them after every change |
| `npm run test:e2e` | Drives the real app in Chromium. Run it after changing a user flow |
| `npm run deploy` | Builds with OpenNext and deploys to Cloudflare Workers. Run it from Linux or WSL |

## Where things live

- `app/actions.ts` holds every mutation. Each action finds the user, validates its input, then calls `lib/forms.ts`.
- `lib/forms.ts` holds every query. Any query on a user's data takes the owner's email.
- `lib/form-definition.ts` holds the form types and parses AI output, stored rows, and submitted answers.
- `lib/server.ts` wires up the database and the signed-in user. Pages and routes import from here.
- `worker.mjs` is the Cloudflare entry. It answers `Range` requests for the demo videos and passes the rest to Next.js.

## Rules

- Database and Gemini access stay on the server. Never give a secret a `NEXT_PUBLIC_` name.
- `middleware.ts` only redirects guests. Pages and actions still call `requireOwner()`.
- Call `forms()` inside each request. A Worker cannot reuse a database connection from another request.
- Production has rows written by older versions. Read them through `parseFormDefinition`, never `JSON.parse`.
- Every visible text goes in both `locales/en` and `locales/he`. A test compares the two.
- Use the `verify-formcraft` skill to check a change in the browser.
