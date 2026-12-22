import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getCourse, localizePhases } from "@/domain/lessons";
import { Timeline } from "@/features/learning/Timeline";
import { getLessonCatalog, getTimeline } from "@/server/queries";

type Props = PageProps<"/learning/[courseId]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const course = getCourse((await params).courseId);
  return { title: course && (await getTranslations("courses"))(course.id) };
}

export default async function CoursePage({ params }: Props) {
  const course = getCourse((await params).courseId);
  if (!course) notFound();
  const [{ states }, catalog] = await Promise.all([getTimeline(course), getLessonCatalog()]);
  return <Timeline courseId={course.id} states={states} phases={localizePhases(catalog)} />;
}
