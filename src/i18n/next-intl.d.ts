import type { Messages } from "./catalogs";
import type { Locale } from "./config";

// Makes `t("…")` reject unknown keys at compile time.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: Messages;
  }
}
