import esLessons from "../../messages/es/lessons.json";
import esUi from "../../messages/es/ui.json";
import { lessonCatalogSchema, type LessonCatalog } from "../domain/lessons";
import type { Locale } from "./config";

/** Spanish is the reference: every other language must have the same keys or it will not compile. */
export type Messages = typeof esUi;

/** Interface text, served by next-intl to server and client components. */
export const MESSAGES: Record<Locale, Messages> = { es: esUi };

/** Lesson text. Kept apart from MESSAGES so the whole course is not sent to the browser on every page. */
export const LESSON_CATALOGS: Record<Locale, LessonCatalog> = { es: lessonCatalogSchema.parse(esLessons) };
