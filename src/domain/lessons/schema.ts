import { z } from "zod";

const stringNumber = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5), z.literal(6)]);
/** Right-hand fingers in classical notation: p thumb, i index, m middle, a ring. */
export const fingerSchema = z.enum(["p", "i", "m", "a"]);

export const highwayNoteSchema = z.object({
  /** Position in beats from the start (0 = first beat after the count-in). */
  beat: z.number().min(0),
  string: stringNumber,
  fret: z.number().int().min(0).max(19),
  finger: fingerSchema.optional(),
});
export type HighwayNote = z.infer<typeof highwayNoteSchema>;

/** Pass criteria. Every one that is defined must be met. */
export const criteriaSchema = z.object({
  /** 0..1. DEFAULT_PASS_ACCURACY applies when omitted. */
  accuracy: z.number().min(0).max(1).optional(),
  maxVolumeSpreadDb: z.number().positive().optional(),
  maxDurationSec: z.number().positive().optional(),
});
export type Criteria = z.infer<typeof criteriaSchema>;

const base = {
  id: z.string(),
  /** When true, it must be passed to complete the lesson. */
  required: z.boolean(),
  criteria: criteriaSchema.default({}),
};

export const exerciseSchema = z.discriminatedUnion("type", [
  z.object({ ...base, type: z.literal("checklist") }),
  z.object({ ...base, type: z.literal("tuning"), toleranceCents: z.number().positive() }),
  z.object({ ...base, type: z.literal("find-string"), rounds: z.number().int().positive() }),
  z.object({
    ...base,
    type: z.literal("highway"),
    /** wait: the highway stops until the right note is played. tempo: it moves at a fixed tempo. */
    mode: z.enum(["wait", "tempo"]),
    bpm: z.number().positive(),
    toleranceMs: z.number().positive(),
    notes: z.array(highwayNoteSchema).min(1),
  }),
]);
export type Exercise = z.infer<typeof exerciseSchema>;
export type ExerciseOf<T extends Exercise["type"]> = Extract<Exercise, { type: T }>;

export const lessonSchema = z.object({
  id: z.string(),
  number: z.number().int().positive(),
  phase: z.number().int().positive(),
  /** Empty = planned lesson, not playable yet. */
  exercises: z.array(exerciseSchema).default([]),
});
export type Lesson = z.infer<typeof lessonSchema>;

// Text, one catalogue per language (messages/<locale>/lessons.json).

const exerciseTextSchema = z.object({
  title: z.string(),
  description: z.string(),
  tips: z.array(z.string()).default([]),
  /** Points to tick off. Only used by "checklist" exercises. */
  items: z.array(z.string()).default([]),
});
const lessonTextSchema = z.object({
  title: z.string(),
  summary: z.string(),
  theory: z.array(z.string()).min(1),
  goals: z.array(z.string()).min(1),
  /** Keyed by exercise id. */
  exercises: z.record(z.string(), exerciseTextSchema).default({}),
});
const phaseTextSchema = z.object({ title: z.string(), outcome: z.string() });

export const lessonCatalogSchema = z.object({
  /** Keyed by phase number. */
  phases: z.record(z.string(), phaseTextSchema),
  /** Keyed by lesson id. */
  lessons: z.record(z.string(), lessonTextSchema),
});
export type LessonCatalog = z.infer<typeof lessonCatalogSchema>;

export type LocalizedExercise = Exercise & z.infer<typeof exerciseTextSchema>;
export type LocalizedExerciseOf<T extends Exercise["type"]> = Extract<LocalizedExercise, { type: T }>;
export type LocalizedLesson = Omit<Lesson, "exercises"> & Omit<z.infer<typeof lessonTextSchema>, "exercises"> & { exercises: LocalizedExercise[] };
export type LocalizedPhase = z.infer<typeof phaseTextSchema> & { number: number };
