import { describe, expect, it } from "vitest";
import { COURSES, LESSONS, type ExerciseOf } from "../src/domain/lessons";
import { buildTimeline, courseCompletion, evaluate } from "../src/domain/progress";
import { EMPTY_FILTERS, filterSongs, type Song } from "../src/domain/song";
import { ageFrom, registerSchema } from "../src/domain/user";
import { HighwayGame, volumeSpread } from "../src/game/highway";
import { randomStrings } from "../src/game/find-string";
import { rng } from "./synth";

const highway = (mode: "wait" | "tempo") =>
  LESSONS[1].exercises.find((e): e is ExerciseOf<"highway"> => e.type === "highway" && e.mode === mode)!;
const done = (lessonId: string, exerciseId: string) => ({ lessonId, exerciseId, bestAccuracy: 1, passed: true, attempts: 1 });

describe("timeline", () => {
  it("starts with only lesson 1 available", () => {
    const t = buildTimeline(LESSONS, []);
    expect(t.map((x) => x.status)).toEqual(["available", ...Array(9).fill("locked")]);
    expect(t[0].current).toBe(true);
  });
  it("requires every mandatory exercise to unlock", () => {
    expect(buildTimeline(LESSONS, [done("l01", "afinar")])[1].status).toBe("locked");
    const t = buildTimeline(LESSONS, [done("l01", "afinar"), done("l01", "reconocer")]);
    expect(t.slice(0, 3).map((x) => x.status)).toEqual(["completed", "available", "locked"]);
  });
});

describe("courses", () => {
  const completion = (...ids: string[]) => courseCompletion(buildTimeline(LESSONS, ids.map((id) => done("l01", id))));
  it("counts half-finished lessons and only mandatory exercises", () => {
    expect(completion()).toBe(0);
    expect(completion("postura")).toBe(0);
    expect(completion("afinar")).toBeCloseTo(0.05);
    expect(completion("afinar", "reconocer")).toBeCloseTo(0.1);
  });
  it("does not repeat lesson ids across courses", () => {
    const ids = COURSES.flatMap((c) => c.lessons.map((l) => l.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("criteria", () => {
  it("uses 80 % when the lesson does not set its own", () => {
    expect(evaluate({ criteria: {} }, { accuracy: 0.8 }).passed).toBe(true);
    expect(evaluate({ criteria: {} }, { accuracy: 0.79 }).passed).toBe(false);
    expect(evaluate({ criteria: { accuracy: 0.9 } }, { accuracy: 0.89 }).passed).toBe(false);
  });
  it("does not pass if a required measure is missing", () => {
    expect(evaluate({ criteria: { maxVolumeSpreadDb: 6 } }, { accuracy: 1 }).passed).toBe(false);
  });
});

describe("highway at tempo", () => {
  it("lesson 2 validation is 32 notes and passes when played on time", () => {
    const g = new HighwayGame(highway("tempo"));
    expect(g.notes).toHaveLength(32);
    for (const n of g.notes) { g.tick(n.time + 4); g.play(n.time + 0.08, n.midi, -20); }
    expect(g.finished).toBe(true);
    expect(evaluate(highway("tempo"), g.metrics).passed).toBe(true);
  });
  it("classifies late, early, wrong and missed notes", () => {
    const g = new HighwayGame(highway("tempo"));
    g.play(0.15, 64, -20);
    g.play(0.85, 64, -20);
    g.play(2, 59, -20);
    g.tick(4 + 4);
    expect(g.notes.slice(0, 4).map((n) => n.status)).toEqual(["late", "early", "wrong", "miss"]);
    expect(g.notes[4].status).toBe("pending");
    expect(g.liveAccuracy).toBe(0);
  });
});

describe("highway in wait mode", () => {
  it("stops until the right note and does not count as a hit after a mistake", () => {
    const g = new HighwayGame(highway("wait"));
    g.tick(0); g.tick(30);
    expect(g.position).toBe(0);
    g.play(0, 59, -20);
    expect(g.waiting).toBe(true);
    g.play(0, 64, -20);
    expect(g.notes[0].status).toBe("retry");
    g.tick(60);
    expect(g.position).toBe(1);
    g.play(0, 59, -20);
    expect(g.notes[1].status).toBe("hit");
  });
});

it("volume spread tolerates one stray note", () => {
  expect(volumeSpread([...Array(31).fill(-20), -2])).toBe(0);
  expect(volumeSpread([-30, -20, -30, -20])).toBeCloseTo(10);
});
it("never repeats a string twice in a row", () => {
  const s = randomStrings(200, rng(1));
  expect(s.some((x, i) => i > 0 && x === s[i - 1])).toBe(false);
  expect(new Set(s).size).toBe(6);
});
it("filters songs ignoring accents and case", () => {
  const song = { id: "a", title: "De música ligera", artist: "Soda Stereo", genre: "Rock", year: 1990, instruments: ["guitarra"] } as Song;
  expect(filterSongs([song], { ...EMPTY_FILTERS, title: "MUSICA" })).toHaveLength(1);
  expect(filterSongs([song], { ...EMPTY_FILTERS, instrument: "piano" })).toHaveLength(0);
  expect(filterSongs([song], { ...EMPTY_FILTERS, year: "1990", genre: "Rock" })).toHaveLength(1);
});
it("computes age and validates registration", () => {
  expect(ageFrom("2000-12-31", new Date(2026, 11, 21))).toBe(25);
  expect(registerSchema.safeParse({ name: "Ana", nickname: "a", birthDate: "2999-01-01" }).success).toBe(false);
});
