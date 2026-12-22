"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { PublicUser } from "@/server/queries";
import { ProfileModal } from "./ProfileModal";

export function Topbar({ user, users }: { user: PublicUser | null; users: PublicUser[] }) {
  const t = useTranslations("profile");
  const [open, setOpen] = useState(false);
  const home = usePathname() === "/";
  return (
    <header className="topbar">
      {home ? <span /> : <Link href="/" className="brand">Smash <b>Notes</b></Link>}
      <button className="badge" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <span className="avatar" aria-hidden>{user?.nickname[0] ?? "?"}</span>
        {user?.nickname ?? t("choose")}
      </button>
      {/* Without a profile the modal is always open. */}
      {(open || !user) && <ProfileModal user={user} users={users} onClose={() => setOpen(false)} />}
    </header>
  );
}
