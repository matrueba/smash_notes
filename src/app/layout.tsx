import type { Metadata } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getTranslations } from "next-intl/server";
import { Barlow, Barlow_Condensed, Protest_Revolution } from "next/font/google";
import { Topbar } from "@/components/Topbar";
import { Backdrop } from "@/components/Backdrop";
import { getActiveUser, listUsers } from "@/server/queries";
import "./globals.css";

const display = Protest_Revolution({ weight: "400", subsets: ["latin", "latin-ext"], variable: "--font-display" });
const ui = Barlow_Condensed({ weight: ["700", "800"], style: ["normal", "italic"], subsets: ["latin", "latin-ext"], variable: "--font-ui" });
const body = Barlow({ weight: ["400", "600"], subsets: ["latin", "latin-ext"], variable: "--font-body" });

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("metadata");
  return { title: { default: "Smash Notes", template: "%s | Smash Notes" }, description: t("description") };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [locale, user, users] = await Promise.all([getLocale(), getActiveUser(), listUsers()]);
  return (
    <html lang={locale} className={`${display.variable} ${ui.variable} ${body.variable}`}>
      <body>
        {/* Passes the locale and the interface text on to client components. */}
        <NextIntlClientProvider>
          <div className="shell">
            <Backdrop />
            <Topbar user={user} users={users} />
            {children}
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
