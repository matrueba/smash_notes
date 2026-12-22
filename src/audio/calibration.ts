const MAX_LATENCY_SEC = 0.5;
/** Clicks that must be heard, out of the 10 played, to trust the result. */
const MIN_HEARD = 6;

export type CalibrationResult =
  | { ok: true; roundTripMs: number; spreadMs: number; heard: number }
  | { ok: false; reason: "silent" | "unstable"; heard: number };

/** Matches each click with the first onset after it. Uses the median, so a stray noise does not affect the result. */
export function analyseCalibration(clicks: readonly number[], onsets: readonly number[]): CalibrationResult {
  const delays = clicks
    .map((c) => onsets.find((o) => o >= c - 0.005 && o - c < MAX_LATENCY_SEC))
    .flatMap((o, i) => (o === undefined ? [] : [(o - clicks[i]) * 1000]))
    .sort((a, b) => a - b);
  if (delays.length < MIN_HEARD) return { ok: false, reason: "silent", heard: delays.length };
  const median = delays[delays.length >> 1];
  // Median absolute deviation: how much the delay varies between clicks.
  const spreadMs = delays.map((d) => Math.abs(d - median)).sort((a, b) => a - b)[delays.length >> 1];
  if (spreadMs > 20) return { ok: false, reason: "unstable", heard: delays.length };
  return { ok: true, roundTripMs: Math.max(0, Math.round(median)), spreadMs: Math.round(spreadMs), heard: delays.length };
}

/**
 * Delay to subtract from each detected note. With an audible metronome the player follows the delayed sound,
 * so the full round trip counts; with a visual one only the input does.
 */
export function compensationSec(s: { roundTripMs: number | null; outputMs: number; metronomeSound: boolean }): number {
  if (s.roundTripMs === null) return 0;
  return Math.max(0, s.metronomeSound ? s.roundTripMs : s.roundTripMs - s.outputMs) / 1000;
}
