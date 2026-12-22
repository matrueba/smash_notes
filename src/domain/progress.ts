import { z } from "zod";
import type { Exercise, Lesson } from "./lessons/schema";

/** Threshold used when the exercise does not define its own. */
export const DEFAULT_PASS_ACCURACY = 0.8;

/** Measured result of an exercise. The verdict always comes from `evaluate`. */
export const metricsSchema = z.object({
  accuracy: z.number().min(0).max(1),
  volumeSpreadDb: z.number().min(0).optional(),
  durationSec: z.number().min(0).optional(),
});
export type Metrics = z.infer<typeof metricsSchema>;

/** One criterion compared with its limit. Holds data only; the interface puts it into words. `value` is missing if it was not measured. */
export interface Check { kind: "accuracy" | "volumeSpread" | "duration"; value?: number; limit: number; ok: boolean }

/** Single source of truth for passing an exercise. A required measure that is missing counts as failed. */
export function evaluate(exercise: Pick<Exercise, "criteria">, m: Metrics): { passed: boolean; checks: Check[] } {
  const { accuracy = DEFAULT_PASS_ACCURACY, maxVolumeSpreadDb, maxDurationSec } = exercise.criteria;
  const checks: Check[] = [
    // The epsilon absorbs rounding errors in ratios such as 18/20.
    { kind: "accuracy", value: m.accuracy, limit: accuracy, ok: m.accuracy >= accuracy - 1e-9 },
  ];
  if (maxVolumeSpreadDb !== undefined) {
    const v = m.volumeSpreadDb;
    checks.push({ kind: "volumeSpread", value: v, limit: maxVolumeSpreadDb, ok: v !== undefined && v <= maxVolumeSpreadDb });
  }
  if (maxDurationSec !== undefined) {
    const d = m.durationSec;
    checks.push({ kind: "duration", value: d, limit: maxDurationSec, ok: d !== undefined && d <= maxDurationSec });
  }
  return { passed: checks.every((c) => c.ok), checks };
}

export interface ExerciseProgress { lessonId: string; exerciseId: string; bestAccuracy: number; passed: boolean; attempts: number }
export type LessonStatus = "locked" | "available" | "completed";
export interface LessonState<L extends Lesson = Lesson> { lesson: L; status: LessonStatus; playable: boolean; current: boolean; passed: number; required: number }

/** A lesson unlocks when the previous one is completed; once passed, nothing locks again. */
export function buildTimeline<L extends Lesson>(lessons: readonly L[], progress: readonly ExerciseProgress[]): LessonState<L>[] {
  const passedKeys = new Set(progress.filter((p) => p.passed).map((p) => `${p.lessonId}/${p.exerciseId}`));
  let previousCompleted = true;
  let currentAssigned = false;
  return lessons.map((lesson) => {
    const required = lesson.exercises.filter((e) => e.required);
    const passed = required.filter((e) => passedKeys.has(`${lesson.id}/${e.id}`)).length;
    const completed = required.length > 0 && passed === required.length;
    const status: LessonStatus = completed ? "completed" : previousCompleted ? "available" : "locked";
    // Only the first available lesson is marked as the current one.
    const current = status === "available" && !currentAssigned;
    if (current) currentAssigned = true;
    previousCompleted = completed;
    return { lesson, status, playable: lesson.exercises.length > 0, current, passed, required: required.length };
  });
}

/**
 * Share of a course that is done, 0..1. Every lesson weighs the same and a half-done one counts in part.
 * Planned lessons count as pending, so the course is not complete until they exist and are passed.
 */
export function courseCompletion(states: readonly Pick<LessonState, "passed" | "required">[]): number {
  if (!states.length) return 0;
  return states.reduce((sum, s) => sum + (s.required ? s.passed / s.required : 0), 0) / states.length;
}
