import { sql } from "drizzle-orm";
import { integer, primaryKey, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    nickname: text("nickname").notNull(),
    birthDate: text("birth_date").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    lastLoginAt: integer("last_login_at", { mode: "timestamp_ms" }).notNull(),
  },
  // Nicknames are unique regardless of case.
  (t) => [uniqueIndex("users_nickname_ci").on(sql`lower(${t.nickname})`)],
);

/** One row per user, created on the first change. See settingsSchema for the meaning of each field. */
export const userSettings = sqliteTable("user_settings", {
  userId: text("user_id").primaryKey().references(() => users.id, { onDelete: "cascade" }),
  noteNaming: text("note_naming", { enum: ["latin", "american"] }).notNull(),
  metronomeSound: integer("metronome_sound", { mode: "boolean" }).notNull(),
  roundTripMs: real("round_trip_ms"),
  outputMs: real("output_ms").notNull(),
});

/** Best result per exercise. lessonId and exerciseId are the ids in src/domain/lessons. */
export const exerciseProgress = sqliteTable(
  "exercise_progress",
  {
    userId: text("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    lessonId: text("lesson_id").notNull(),
    exerciseId: text("exercise_id").notNull(),
    bestAccuracy: real("best_accuracy").notNull(),
    passed: integer("passed", { mode: "boolean" }).notNull(),
    attempts: integer("attempts").notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.lessonId, t.exerciseId] })],
);
