import { headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { MESSAGES } from "./catalogs";
import { DEFAULT_LOCALE, LOCALES, negotiateLocale } from "./config";

/** next-intl entry point, registered in next.config.ts. The language comes from the browser, not from the URL. */
export default getRequestConfig(async () => {
  const locale = negotiateLocale((await headers()).get("accept-language"), LOCALES, DEFAULT_LOCALE);
  return { locale, messages: MESSAGES[locale] };
});
