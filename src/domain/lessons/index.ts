import { z } from "zod";
import { lessonSchema, type HighwayNote, type Lesson, type LessonCatalog, type LocalizedLesson, type LocalizedPhase } from "./schema";

export * from "./schema";

export const PHASES = [1, 2, 3] as const;

/** Right-hand fingers i and m take turns. */
const alternate = (i: number) => (i % 2 === 0 ? "i" : "m") as "i" | "m";

/** One note per beat, alternating between strings 1 and 2. */
const oneNotePerString: HighwayNote[] = Array.from({ length: 16 }, (_, i) => ({
  beat: i, string: i % 2 === 0 ? 1 : 2, fret: 0, finger: alternate(i),
}));
/** Four beats on each string, alternating. */
const fourPerString: HighwayNote[] = Array.from({ length: 32 }, (_, i) => ({
  beat: i, string: Math.floor(i / 4) % 2 === 0 ? 1 : 2, fret: 0, finger: alternate(i),
}));

/**
 * Lesson structure only; the text lives in messages/<locale>/lessons.json under the same ids.
 * Never rename an id: saved progress is keyed by them.
 */
export const LESSONS = z.array(lessonSchema).parse([
  {
    id: "l01", number: 1, phase: 1,
    exercises: [
      { id: "postura", type: "checklist", required: false },
      { id: "afinar", type: "tuning", required: true, toleranceCents: 5, criteria: { accuracy: 1, maxDurationSec: 180 } },
      { id: "reconocer", type: "find-string", required: true, rounds: 20, criteria: { accuracy: 0.9 } },
    ],
  },
  {
    id: "l02", number: 2, phase: 1,
    exercises: [
      { id: "alternar", type: "highway", required: false, mode: "wait", bpm: 60, toleranceMs: 100, notes: oneNotePerString },
      {
        id: "pulso", type: "highway", required: true, mode: "tempo", bpm: 60, toleranceMs: 100, notes: fourPerString,
        criteria: { accuracy: 0.9, maxVolumeSpreadDb: 6 },
      },
    ],
  },
  // Planned lessons: without exercises they are listed as "coming soon".
  { id: "l03", number: 3, phase: 1 },
  { id: "l04", number: 4, phase: 1 },
  { id: "l05", number: 5, phase: 2 },
  { id: "l06", number: 6, phase: 2 },
  { id: "l07", number: 7, phase: 2 },
  { id: "l08", number: 8, phase: 3 },
  { id: "l09", number: 9, phase: 3 },
  { id: "l10", number: 10, phase: 3 },
]);

/**
 * One course per instrument. The id is part of the URL and its name is under "courses" in messages/<locale>/ui.json.
 * Lesson ids must be unique across courses, because progress is saved without the course.
 */
export const COURSES = [{ id: "guitarra-clasica", lessons: LESSONS }] as const;
export type Course = (typeof COURSES)[number];
export type CourseId = Course["id"];

export const getCourse = (id: string): Course | undefined => COURSES.find((c) => c.id === id);
export const getCourseOfLesson = (lessonId: string): Course | undefined => COURSES.find((c) => c.lessons.some((l) => l.id === lessonId));

/** Joins a lesson with its text. Throws if the catalogue is incomplete. */
export function localizeLesson(lesson: Lesson, catalog: LessonCatalog): LocalizedLesson {
  const text = catalog.lessons[lesson.id];
  if (!text) throw new Error(`Missing text for lesson ${lesson.id}`);
  const { exercises: exerciseTexts, ...lessonText } = text;
  return {
    ...lesson,
    ...lessonText,
    exercises: lesson.exercises.map((exercise) => {
      const exerciseText = exerciseTexts[exercise.id];
      if (!exerciseText) throw new Error(`Missing text for exercise ${lesson.id}/${exercise.id}`);
      return { ...exercise, ...exerciseText };
    }),
  };
}

export const localizePhases = (catalog: LessonCatalog): LocalizedPhase[] =>
  PHASES.map((number) => {
    const text = catalog.phases[number];
    if (!text) throw new Error(`Missing text for phase ${number}`);
    return { number, ...text };
  });
