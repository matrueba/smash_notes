"use server";

import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { refresh } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getCourseOfLesson } from "@/domain/lessons";
import { evaluate, metricsSchema, type Metrics } from "@/domain/progress";
import { registerSchema, settingsSchema, type FieldError, type RegisterInput, type Settings } from "@/domain/user";
import { db } from "./db";
import { getActiveUser, getSettings, getTimeline, USER_COOKIE } from "./queries";
import { exerciseProgress, users, userSettings } from "./schema";

/** Codes, not text: the interface translates them. */
export type ActionError =
  | "invalidFields" | "profileGone" | "settingsNeedProfile" | "invalidSettings"
  | "progressNeedsProfile" | "invalidResult" | "lessonLocked";
export type ActionResult = { ok: true } | { ok: false; error: ActionError; fields?: Partial<Record<keyof RegisterInput, FieldError>> };

/** Remembers the profile in this browser for a year. There are no passwords: everything is local. */
async function activate(userId: string) {
  (await cookies()).set(USER_COOKIE, userId, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365 });
}

export async function registerUser(input: RegisterInput): Promise<ActionResult> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    // registerSchema only emits FieldError codes as messages.
    const { fieldErrors } = z.flattenError(parsed.error) as { fieldErrors: Partial<Record<keyof RegisterInput, FieldError[]>> };
    return {
      ok: false, error: "invalidFields",
      fields: { name: fieldErrors.name?.[0], nickname: fieldErrors.nickname?.[0], birthDate: fieldErrors.birthDate?.[0] },
    };
  }
  const taken = db().select({ id: users.id }).from(users).where(sql`lower(${users.nickname}) = lower(${parsed.data.nickname})`).get();
  if (taken) return { ok: false, error: "invalidFields", fields: { nickname: "nicknameTaken" } };
  const now = new Date();
  const id = randomUUID();
  db().insert(users).values({ id, ...parsed.data, createdAt: now, lastLoginAt: now }).run();
  await activate(id);
  refresh();
  return { ok: true };
}

export async function loginUser(userId: string): Promise<ActionResult> {
  const id = z.string().parse(userId);
  const updated = db().update(users).set({ lastLoginAt: new Date() }).where(eq(users.id, id)).run();
  if (!updated.changes) return { ok: false, error: "profileGone" };
  await activate(id);
  refresh();
  return { ok: true };
}

export async function saveSettings(patch: Partial<Settings>): Promise<ActionResult> {
  const user = await getActiveUser();
  if (!user) return { ok: false, error: "settingsNeedProfile" };
  const parsed = settingsSchema.partial().safeParse(patch);
  if (!parsed.success) return { ok: false, error: "invalidSettings" };
  const next = { ...(await getSettings()), ...parsed.data };
  db().insert(userSettings).values({ userId: user.id, ...next }).onConflictDoUpdate({ target: userSettings.userId, set: next }).run();
  refresh();
  return { ok: true };
}

/** The verdict is recalculated here; the client only sends measurements. The best result is always kept. */
export async function saveResult(lessonId: string, exerciseId: string, input: Metrics): Promise<ActionResult> {
  const user = await getActiveUser();
  if (!user) return { ok: false, error: "progressNeedsProfile" };
  const metrics = metricsSchema.safeParse(input);
  const course = getCourseOfLesson(lessonId);
  const exercise = course?.lessons.find((l) => l.id === lessonId)?.exercises.find((e) => e.id === exerciseId);
  if (!metrics.success || !course || !exercise) return { ok: false, error: "invalidResult" };
  const { states } = await getTimeline(course);
  if (states.find((s) => s.lesson.id === lessonId)?.status === "locked") return { ok: false, error: "lessonLocked" };

  const { passed } = evaluate(exercise, metrics.data);
  const { accuracy } = metrics.data;
  const key = and(eq(exerciseProgress.userId, user.id), eq(exerciseProgress.lessonId, lessonId), eq(exerciseProgress.exerciseId, exerciseId));
  db().transaction((tx) => {
    const prev = tx.select().from(exerciseProgress).where(key).get();
    const row = {
      bestAccuracy: Math.max(accuracy, prev?.bestAccuracy ?? 0),
      passed: passed || (prev?.passed ?? false),
      attempts: (prev?.attempts ?? 0) + 1,
      updatedAt: new Date(),
    };
    if (prev) tx.update(exerciseProgress).set(row).where(key).run();
    else tx.insert(exerciseProgress).values({ userId: user.id, lessonId, exerciseId, ...row }).run();
  });
  return { ok: true };
}
