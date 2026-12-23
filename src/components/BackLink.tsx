import Link from "next/link";
import { useTranslations } from "next-intl";

/** Way back to the parent screen, at the top of every screen except the menu. to: name of that screen. */
export function BackLink({ href, to }: { href: string; to: "menu" | "instruments" | "path" | "tools" }) {
  const t = useTranslations("back");
  return <Link href={href} className="back">← {t(to)}</Link>;
}
