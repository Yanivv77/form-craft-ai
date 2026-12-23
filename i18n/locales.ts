const LOCALES = ["en", "he"] as const;
export type Locale = (typeof LOCALES)[number];

export const toLocale = (value: string | undefined): Locale =>
  LOCALES.find((locale) => locale === value) ?? "en";
