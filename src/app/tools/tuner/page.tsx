import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { TunerTool } from "@/features/tuner/TunerTool";
import { getSettings } from "@/server/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("metadata"))("tuner") });

export default async function TunerPage() {
  return <TunerTool naming={(await getSettings()).noteNaming} />;
}
