# FormCraftAI - AI-Powered Form Builder

## Live Website
[FormCraftAI - Create professional forms in seconds with AI](https://form-craft-ai-sooty.vercel.app/)

## Why FormCraftAI: Key Benefits
* ✨ **Instant Form Generation**: Create forms from natural language descriptions using AI
* 🌐 **Multilingual Support**: Full RTL support for English and Hebrew
* 🔍 **Real-time Analytics**: Track form responses and generate insights
* 🚫 **No-Code Required**: User-friendly interface for all skill levels
* 🎨 **Customizable Design**: Multiple themes and styling options

## Tech Stack
### Frontend
* Next.js with TypeScript
* Tailwind CSS for styling
* shadcn/ui components
* next-intl for internationalization

### Backend & Database
* Drizzle ORM
* PostgreSQL
* Clerk Authentication

### AI & Exports
* Google Gemini with structured output
* Excel export of responses

## Features
### AI Form Generation
Describe a form in plain language, in English or Hebrew. Gemini returns the title, fields, types and options, groups long forms into sections, and you land in the editor. There you can change questions by hand or describe the change and let Gemini make it. Each account gets 10 AI uses in total.

### Multilingual Support
* English and Hebrew translations
* RTL layout support
* Localized UI components

### Form Management
* Add, move, change and remove questions and sections
* Share forms by link. Long forms show one section at a time and keep the answers through a refresh
* Read responses in the dashboard or export them to Excel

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
git clone https://github.com/Yanivv77/FormCraftAI.git
cd FormCraftAI
npm install
cp .env.example .env.local   # then add your two Clerk keys
npm run dev:local
```

`dev:local` runs the app with an in-memory Postgres and a fake Gemini that always returns the same form. Data is gone when you stop it.

To use real services, also set `DATABASE_URL` and `GEMINI_API_KEY` in `.env.local`, then run:

```bash
npm run db:push
npm run dev
```

Run `npm run db:push` again after any change to `configs/schema.ts`, before you deploy the code that needs it.

The limit on form submissions tells visitors apart by the `x-forwarded-for` header. Vercel sets it. If you host the app elsewhere, your proxy must overwrite what the visitor sends.

Keep both of those names free of the `NEXT_PUBLIC_` prefix. Next.js sends every `NEXT_PUBLIC_` value to the browser.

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
