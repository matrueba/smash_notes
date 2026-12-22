import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CoursePicker } from "@/features/learning/CoursePicker";
import { getCourseSummaries } from "@/server/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("metadata"))("learning") });

export default async function LearningPage() {
  return <CoursePicker courses={await getCourseSummaries()} />;
}
