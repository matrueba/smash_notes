import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { BackLink } from "@/components/BackLink";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("metadata"))("tools") });

export default async function ToolsPage() {
  const t = await getTranslations("tools");
  return (
    <main>
      <BackLink href="/" to="menu" />
      <h1>{t("title")}</h1>
      <section className="panel stack" style={{ marginTop: "1.6rem", maxWidth: "34rem", justifyItems: "start" }}>
        <h2>{t("tunerTitle")}</h2>
        <p>{t("tunerDescription")}</p>
        <Link href="/tools/tuner" className="btn primary">{t("openTuner")}</Link>
      </section>
    </main>
  );
}
