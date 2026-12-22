import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { desc, eq } from "drizzle-orm";
import { getLocale } from "next-intl/server";
import { COURSES, localizeLesson, type Course, type CourseId } from "@/domain/lessons";
import { buildTimeline, courseCompletion } from "@/domain/progress";
import { DEFAULT_SETTINGS, type Settings } from "@/domain/user";
import { LESSON_CATALOGS } from "@/i18n/catalogs";
import { db } from "./db";
import { exerciseProgress, users, userSettings } from "./schema";

export const USER_COOKIE = "smash_user";
export type PublicUser = { id: string; name: string; nickname: string };

/** Active user: the last one who logged in on this browser. Cached per request. */
export const getActiveUser = cache(async (): Promise<PublicUser | null> => {
  const id = (await cookies()).get(USER_COOKIE)?.value;
  if (!id) return null;
  return db().select({ id: users.id, name: users.name, nickname: users.nickname }).from(users).where(eq(users.id, id)).get() ?? null;
});

/** Most recent first. Reading the cookies keeps the page dynamic, so the list is never frozen at build time. */
export const listUsers = async (): Promise<PublicUser[]> => {
  await cookies();
  return db().select({ id: users.id, name: users.name, nickname: users.nickname }).from(users).orderBy(desc(users.lastLoginAt)).all();
};

/** Without a user, or before their first change, the defaults apply. */
export const getSettings = async (): Promise<Settings> => {
  const user = await getActiveUser();
  if (!user) return DEFAULT_SETTINGS;
  const row = db().select().from(userSettings).where(eq(userSettings.userId, user.id)).get();
  if (!row) return DEFAULT_SETTINGS;
  const { noteNaming, metronomeSound, roundTripMs, outputMs } = row;
  return { noteNaming, metronomeSound, roundTripMs, outputMs };
};

/** Lesson text in the language of the current request. */
export const getLessonCatalog = async () => LESSON_CATALOGS[await getLocale()];

const getProgress = async () => {
  const user = await getActiveUser();
  return user ? db().select().from(exerciseProgress).where(eq(exerciseProgress.userId, user.id)).all() : [];
};

export interface CourseSummary { id: CourseId; completion: number; completed: number; total: number }

/** How far the active user has got in each course. */
export const getCourseSummaries = async (): Promise<CourseSummary[]> => {
  const progress = await getProgress();
  return COURSES.map(({ id, lessons }) => {
    const states = buildTimeline(lessons, progress);
    return { id, completion: courseCompletion(states), completed: states.filter((s) => s.status === "completed").length, total: states.length };
  });
};

/** Lessons of a course with their text and status, plus the raw progress of the active user. */
export const getTimeline = async (course: Course) => {
  const progress = await getProgress();
  const catalog = await getLessonCatalog();
  return { states: buildTimeline(course.lessons.map((l) => localizeLesson(l, catalog)), progress), progress };
};
