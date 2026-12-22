import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { SongLibrary } from "@/features/library/SongLibrary";
import { loadSongs } from "@/server/songs";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("metadata"))("practice") });

export default async function PracticePage() {
  // The songs/ folder is read on every visit, not at build time.
  await connection();
  return <SongLibrary songs={await loadSongs(await getLocale())} />;
}
