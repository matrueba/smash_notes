import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { getCourse } from "@/domain/lessons";
import { LessonPlayer } from "@/features/learning/LessonPlayer";
import { getActiveUser, getSettings, getTimeline } from "@/server/queries";

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getTranslations("metadata"))("play") });

export default async function PlayPage({ params }: PageProps<"/learning/[courseId]/[lessonId]/play">) {
  const { courseId, lessonId } = await params;
  const course = getCourse(courseId);
  if (!course) notFound();
  const [user, settings, { states, progress }] = await Promise.all([getActiveUser(), getSettings(), getTimeline(course)]);
  const state = states.find((s) => s.lesson.id === lessonId);
  if (!state) notFound();
  if (state.status === "locked" || !state.playable) redirect(`/learning/${course.id}`);
  const passed = progress.filter((p) => p.lessonId === lessonId && p.passed).map((p) => p.exerciseId);
  // The key restarts the player when the profile changes.
  return <LessonPlayer key={user?.id} courseId={course.id} lesson={state.lesson} settings={settings} initialPassed={passed} />;
}
