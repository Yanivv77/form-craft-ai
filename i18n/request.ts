import { cookies } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { toLocale } from "./locales";

export default getRequestConfig(async () => {
  const locale = toLocale((await cookies()).get("language")?.value);
  const messages = (await import(`@/locales/${locale}/translation.json`)).default;
  return { locale, messages };
});
