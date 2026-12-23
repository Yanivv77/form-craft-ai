# FormCraftAI

Describe a form in English or Hebrew. FormCraftAI turns your prompt into editable questions, groups them into sections, and gives you a link to share.

[Open the app](https://form-craft-ai.yanivv77.workers.dev) · [Watch the 25-second demo](docs/media/formcraftai.mp4) · [Run locally](#quick-start)

<a href="docs/media/formcraftai.mp4">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/media/formcraftai-poster.webp">
    <source media="(max-width: 540px)" srcset="docs/media/formcraftai-mobile.webp">
    <img src="docs/media/formcraftai.webp" alt="Each phrase of a Design Week registration prompt flies into a form and becomes a question. The finished form has 11 questions in 3 sections. It is shared with a link, and the answers are exported to Excel.">
  </picture>
</a>

*Select the preview for the full 1080p video with music. The responses in it are made up.*

## Try the demo prompt

> Create a registration form for Design Week. Collect name, work email, company and job title. Ask for ticket type, days attending and a workshop. Include travel dates, dietary needs and access needs.

Paste the prompt into the dashboard and select **Create form**. AI groups 11 questions into **Attendee**, **Sessions**, and **Travel** sections and chooses matching controls—radio buttons for a single ticket, checkboxes for multiple days and dietary needs, a workshop dropdown, arrival and departure date pickers, and a notes box for access needs.

To try an AI edit, enter “Add a phone number to Attendee and make company required” under **Change with AI** and select **Apply change**.

## Features

- **Draft and edit.** Gemini picks field types and answer options. Add, move, rewrite, or remove questions and sections by hand or with a prompt.
- **Customize the form.** Choose a theme and background. The interface supports English and right-to-left Hebrew.
- **Share one link.** Accept guest responses or require sign-in. Long forms show one section at a time and keep answers through a page refresh.
- **Review responses.** Open an individual submission in the dashboard or export all responses to Excel with a column for each question.

Each account gets 10 AI uses in total. Generating a form or requesting an AI edit uses one. Manual edits do not use AI.

## Tech Stack

| Layer | Tools |
| --- | --- |
| Interface | Next.js, TypeScript, Tailwind CSS, shadcn/ui, next-intl |
| Authentication and data | Clerk, Drizzle ORM, PostgreSQL |
| Generation and export | Google Gemini with structured output, write-excel-file |

## Project Structure
```
app/
  actions.ts        every mutation (server actions)
  aiform/           the public form
  dashboard/        forms, responses, Excel export
  edit-form/        the editor
  _components/      shared components
lib/                queries, form parsing, AI generation
configs/            database schema and connection
locales/            English and Hebrew texts
tests/              unit and database tests
e2e/                browser tests and the local test services
```

## Quick Start
You need Node 22 or newer and a free [Clerk](https://clerk.com) development app.

```bash
git clone https://github.com/Yanivv77/form-craft-ai.git
cd form-craft-ai
npm install
cp .env.example .env.local   # then add your two Clerk keys
npm run dev:local
```

`dev:local` runs the app with an in-memory Postgres database and a Gemini stub. It always generates a yoga retreat form, even with the Design Week prompt. Data is gone when you stop it.

To generate forms from your own prompts, set `DATABASE_URL` and `GEMINI_API_KEY` in `.env.local`. To use another model than `gemini-3.8-flash`, also set `GEMINI_MODEL`. Keep these names free of the `NEXT_PUBLIC_` prefix so these secrets stay on the server.

```bash
npm run db:push
npm run dev
```

Run `npm run db:push` again after any change to `configs/schema.ts`, before you deploy the code that needs it.

The limit on form submissions tells visitors apart by the `cf-connecting-ip` header. Cloudflare sets it. If you host the app elsewhere, your proxy must set it and overwrite what the visitor sends.

## Deploy to Cloudflare
The app runs on Cloudflare Workers through [OpenNext](https://opennext.js.org/cloudflare). On Windows, build in WSL.

1. Store the secrets once: run `npx wrangler secret put` for each of `DATABASE_URL`, `GEMINI_API_KEY` and `CLERK_SECRET_KEY`. Add `GEMINI_MODEL` to choose the model.
2. Keep only the `NEXT_PUBLIC_` values in the `.env.local` of the folder you deploy from. The build copies env files into the bundle.
3. Run `npm run deploy`. To try the build locally first, run `npm run preview` with the secrets in `.dev.vars`.

## Checks
```bash
npm run lint
npm run typecheck
npm test
npx playwright install chromium   # once
npm run test:e2e
```

## Contributing
Contributions are welcome! Please fork the repository and submit a pull request. For major changes, please open an issue first to discuss what you’d like to change.

## **License**
FormCraftAI is licensed under the MIT License—feel free to use, modify, and distribute the project as needed.

---

## **Get in Touch**
Have questions or feedback? Feel free to reach out or open an issue on GitHub. We’d love to hear how FormCraftAI is helping you transform your Forms!
