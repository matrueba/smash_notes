import { OPEN_STRINGS, centsBetween, nearestString, type StringNumber } from "../domain/music";

/** locked: in tune for long enough to accept the string. */
export interface TunerReading { string: StringNumber; cents: number; inTune: boolean; locked: boolean }

/** Smooths the pitch and decides when a string has been in tune for long enough. */
export class Tuner {
  private history: { time: number; hz: number }[] = [];
  private inTuneSince: number | null = null;
  private lastString: StringNumber | null = null;

  constructor(private toleranceCents = 5, private holdSec = 0.7) {}

  reset() { this.history = []; this.inTuneSince = null; this.lastString = null; }

  /**
   * Returns null until the reading is reliable.
   * @param target String being tuned, or null to pick the closest one.
   */
  push(e: { time: number; hz: number; confidence: number }, target: StringNumber | null): TunerReading | null {
    if (e.confidence < 0.75 || e.hz < 60 || e.hz > 500) return null;
    const last = this.history.at(-1);
    // A pause or a jump of more than 80 cents means a new note: start over.
    if (last && (e.time - last.time > 0.4 || Math.abs(1200 * Math.log2(e.hz / last.hz)) > 80)) {
      this.history = [];
      this.inTuneSince = null;
    }
    this.history.push({ time: e.time, hz: e.hz });
    if (this.history.length > 7) this.history.shift();
    if (this.history.length < 3) return null;

    // The median discards isolated misreadings.
    const hz = this.history.map((h) => h.hz).sort((a, b) => a - b)[this.history.length >> 1];
    const string = target ?? nearestString(hz);
    if (string !== this.lastString) { this.inTuneSince = null; this.lastString = string; }
    const cents = centsBetween(hz, OPEN_STRINGS[string]);
    const inTune = Math.abs(cents) <= this.toleranceCents;
    this.inTuneSince = inTune ? (this.inTuneSince ?? e.time) : null;
    return { string, cents, inTune, locked: this.inTuneSince !== null && e.time - this.inTuneSince >= this.holdSec };
  }
}
