import { IBM_Plex_Sans_Hebrew } from "next/font/google";
import "./globals.css";
import { ClerkProvider } from "@clerk/nextjs";
import { Toaster } from "@/components/ui/sonner";
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getMessages, getTranslations } from "next-intl/server";

const plex = IBM_Plex_Sans_Hebrew({ subsets: ["latin", "hebrew"], weight: ["400", "500", "600"] });

const clerkAppearance = { variables: { colorPrimary: "#0b6b47", borderRadius: "0.5rem" } };

export const metadata = {
  title: "FormCraftAI",
  description: "Describe your form, let AI draft the questions, then customize and share it with a link.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const messages = await getMessages();
  const t = await getTranslations();
  const localization = {
    signIn: { start: { title: t("sign-in.title"), subtitle: t("sign-in.description") } },
    signUp: { start: { title: t("sign-up.title"), subtitle: t("sign-up.description") } },
  };

  return (
    <ClerkProvider appearance={clerkAppearance} localization={localization}>
      <NextIntlClientProvider locale={locale} messages={messages}>
        <html lang={locale} dir={locale === 'he' ? 'rtl' : 'ltr'} data-scroll-behavior="smooth">
          <body className={`${plex.className} antialiased`}>
            {children}
            <Toaster />
          </body>
        </html>
      </NextIntlClientProvider>
    </ClerkProvider>
  );
}
