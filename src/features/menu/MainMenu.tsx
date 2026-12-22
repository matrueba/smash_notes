"use client";
import Image from "next/image";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { GearIcon, NotesIcon, PlayIcon, WrenchIcon } from "@/components/icons";
import css from "./menu.module.css";

const ITEMS = [
  { href: "/learning", label: "learning", Icon: PlayIcon },
  { href: "/practice", label: "practice", Icon: NotesIcon },
  { href: "/tools", label: "tools", Icon: WrenchIcon },
  { href: "/settings", label: "settings", Icon: GearIcon },
] as const;

export function MainMenu() {
  const t = useTranslations("menu");
  const nav = useRef<HTMLElement>(null);
  // Up and down arrows move through the options and wrap around.
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step || !nav.current) return;
    e.preventDefault();
    const links = [...nav.current.querySelectorAll("a")];
    const i = links.indexOf(document.activeElement as HTMLAnchorElement);
    links[(i + step + links.length) % links.length].focus();
  };
  return (
    <main className={css.menu}>
      <h1 className={css.logo}>
        <Image src="/art/logo.webp" alt="Smash Notes" width={1000} height={385} priority />
      </h1>
      <nav ref={nav} aria-label={t("label")} onKeyDown={onKeyDown}>
        {ITEMS.map((item, i) => (
          <Link key={item.href} href={item.href} className={i === 0 ? `bar ${css.main}` : "bar"}>
            <item.Icon />{t(item.label)}
          </Link>
        ))}
      </nav>
    </main>
  );
}
