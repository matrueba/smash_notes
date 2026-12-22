import { fretMidi } from "../domain/music";
import type { ExerciseOf } from "../domain/lessons/schema";
import type { Metrics } from "../domain/progress";

/** hit: on time · retry: right after a mistake (wait mode only) · early/late: right note, wrong moment */
export type NoteStatus = "pending" | "hit" | "retry" | "early" | "late" | "wrong" | "miss";
export interface HighwayNoteState {
  index: number; time: number; string: number; fret: number; finger?: string; midi: number;
  status: NoteStatus; resolvedAt: number; attempts: number; deltaMs?: number; db?: number;
}

/** Grace period for notes already played but still being analysed. */
const DETECTION_LAG_SEC = 0.35;
export const COUNT_IN_BEATS = 4;

/** Highway engine. Pure logic: it takes times and notes; drawing is done elsewhere. */
export class HighwayGame {
  readonly notes: HighwayNoteState[];
  readonly beatSec: number;
  readonly mode: "wait" | "tempo";
  /** Song position in seconds. Negative during the count-in. */
  position: number;
  /** Within the tolerance a note is a hit; within the window it still counts, as early or late. */
  private readonly toleranceSec: number;
  private readonly windowSec: number;
  private lastTick: number | null = null;

  constructor(exercise: ExerciseOf<"highway">) {
    this.mode = exercise.mode;
    this.beatSec = 60 / exercise.bpm;
    this.toleranceSec = exercise.toleranceMs / 1000;
    // At most half the gap between notes, so neighbours do not compete, but never narrower than the tolerance.
    const gaps = exercise.notes.slice(1).map((n, i) => (n.beat - exercise.notes[i].beat) * this.beatSec).filter((g) => g > 0);
    this.windowSec = Math.max(this.toleranceSec, Math.min(0.35, Math.min(Infinity, ...gaps) / 2));
    this.position = -COUNT_IN_BEATS * this.beatSec;
    this.notes = exercise.notes.map((n, index) => ({
      index, time: n.beat * this.beatSec, string: n.string, fret: n.fret, finger: n.finger,
      midi: fretMidi(n.string, n.fret), status: "pending", resolvedAt: 0, attempts: 0,
    }));
  }

  get current() { return this.notes.find((n) => n.status === "pending"); }
  get finished() { return !this.current; }
  /** The highway is stopped at a note that has not been played yet. */
  get waiting() { return this.mode === "wait" && !!this.current && this.position >= this.current.time; }

  /**
   * Moves the song forward and gives up on notes whose time has passed.
   * @param elapsed Seconds since the start of the count-in, on the audio clock.
   */
  tick(elapsed: number): void {
    if (this.mode === "tempo") {
      this.position = elapsed - COUNT_IN_BEATS * this.beatSec;
      for (const n of this.notes) {
        if (n.status === "pending" && this.position > n.time + this.windowSec + DETECTION_LAG_SEC) this.resolve(n, n.attempts ? "wrong" : "miss");
      }
    } else {
      const dt = this.lastTick === null ? 0 : elapsed - this.lastTick;
      this.position = Math.min(this.position + dt, this.current?.time ?? Infinity);
    }
    this.lastTick = elapsed;
  }

  /**
   * Judges a played note. Returns the note it was matched with, or null if there was none.
   * @param playedAt Song position when it was played, with latency already compensated.
   */
  play(playedAt: number, midi: number, db: number): HighwayNoteState | null {
    if (this.mode === "wait") {
      const n = this.current;
      if (!n || this.position < n.time - this.beatSec / 2) return null;
      if (n.midi !== midi) { n.attempts++; return n; }
      n.db = db;
      return this.resolve(n, n.attempts ? "retry" : "hit");
    }
    const inWindow = this.notes.filter((n) => n.status === "pending" && Math.abs(playedAt - n.time) <= this.windowSec);
    if (!inWindow.length) return null;
    // Match with the closest note in time.
    const n = inWindow.reduce((a, b) => (Math.abs(playedAt - b.time) < Math.abs(playedAt - a.time) ? b : a));
    if (n.midi !== midi) { n.attempts++; return n; }
    const delta = playedAt - n.time;
    n.deltaMs = Math.round(delta * 1000);
    n.db = db;
    return this.resolve(n, Math.abs(delta) <= this.toleranceSec + 1e-6 ? "hit" : delta < 0 ? "early" : "late");
  }

  private resolve(n: HighwayNoteState, status: NoteStatus) {
    n.status = status;
    n.resolvedAt = this.position;
    return n;
  }

  /** Live accuracy, 0..1, over the notes already resolved. */
  get liveAccuracy() {
    const done = this.notes.filter((n) => n.status !== "pending");
    return done.length ? done.filter((n) => n.status === "hit").length / done.length : null;
  }
  /** Consecutive hits up to now. */
  get streak() {
    let s = 0;
    for (const n of this.notes) if (n.status !== "pending") s = n.status === "hit" ? s + 1 : 0;
    return s;
  }
  get metrics(): Metrics {
    return {
      accuracy: this.notes.filter((n) => n.status === "hit").length / this.notes.length,
      volumeSpreadDb: volumeSpread(this.notes.flatMap((n) => (n.db === undefined ? [] : [n.db]))),
    };
  }
}

/** Range between the 10th and 90th percentiles: one stray note does not ruin the exercise. */
export function volumeSpread(dbs: readonly number[]): number | undefined {
  if (dbs.length < 2) return undefined;
  const s = [...dbs].sort((a, b) => a - b);
  const at = (p: number) => { const x = p * (s.length - 1), i = Math.floor(x); return s[i] + (s[Math.min(i + 1, s.length - 1)] - s[i]) * (x - i); };
  return at(0.9) - at(0.1);
}
