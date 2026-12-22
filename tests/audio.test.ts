import { describe, expect, it } from "vitest";
import { OPEN_STRINGS, STRING_NUMBERS, midiToHz } from "../src/domain/music";
import { analyseCalibration, compensationSec } from "../src/audio/calibration";
import { Tuner } from "../src/game/tuner";
import { mix, notesOf, rng, run } from "./synth";

describe("detection with synthetic signal", () => {
  it("recognises each open string and places the attack within 25 ms", () => {
    const parts = STRING_NUMBERS.map((s, i) => ({ at: 0.5 + i * 1.2, midi: OPEN_STRINGS[s], dur: 1 }));
    const notes = notesOf(run(mix(8, parts)));
    expect(notes.map((n) => n.midi)).toEqual(parts.map((p) => p.midi));
    notes.forEach((n, i) => expect(Math.abs(n.time - parts[i].at)).toBeLessThan(0.025));
  });

  it("recognises the new string even while the previous one still rings", () => {
    const wrong: string[] = [];
    for (const a of STRING_NUMBERS) for (const b of STRING_NUMBERS) {
      if (a === b) continue;
      const notes = notesOf(run(mix(2, [{ at: 0.4, midi: OPEN_STRINGS[a] }, { at: 1.2, midi: OPEN_STRINGS[b] }])));
      const got = notes.map((n) => n.midi).join();
      if (got !== `${OPEN_STRINGS[a]},${OPEN_STRINGS[b]}`) wrong.push(`${a}->${b}: ${got}`);
    }
    expect(wrong).toEqual([]);
  });

  it("detects the same string repeated, as in lesson 2", () => {
    const parts = Array.from({ length: 16 }, (_, i) => ({ at: 0.5 + i * 0.5, midi: Math.floor(i / 4) % 2 ? 59 : 64, dur: 0.5 }));
    const notes = notesOf(run(mix(9, parts)));
    expect(notes.map((n) => n.midi)).toEqual(parts.map((p) => p.midi));
  });

  it("tells apart fretted notes one semitone apart", () => {
    const midis = [40, 41, 42, 52, 53, 59, 60, 61, 64, 65, 66, 67];
    const notes = notesOf(run(mix(midis.length * 0.8 + 1, midis.map((midi, i) => ({ at: 0.4 + i * 0.8, midi, dur: 0.7 })))));
    expect(notes.map((n) => n.midi)).toEqual(midis);
  });

  it("holds up with repeated and alternating strings at different strengths and timbres", () => {
    const random = rng(42);
    let ok = 0;
    let total = 0;
    for (let k = 0; k < 6; k++) {
      const parts = Array.from({ length: 12 }, (_, i) => ({ at: 0.5 + i * 0.6, midi: random() < 0.5 ? 59 : 64, gain: 0.08 + random() * 0.3, dur: 0.6 + (random() < 0.5 ? 0.5 : 0) }));
      const notes = notesOf(run(mix(8, parts, 0.001)));
      for (const p of parts) { total++; if (notes.some((n) => Math.abs(n.time - p.at) < 0.05 && n.midi === p.midi)) ok++; }
    }
    expect(ok / total).toBeGreaterThanOrEqual(0.95);
  });

  it("does not invent notes from background noise", () => {
    expect(notesOf(run(mix(4, [], 0.002)))).toEqual([]);
  });
});

describe("tuner", () => {
  const feed = (t: Tuner, hz: number, target: 1 | 6 | null) => {
    let r = null;
    for (let i = 0; i < 40; i++) r = t.push({ time: i * 0.032, hz, confidence: 0.95 }, target);
    return r!;
  };
  it("locks an in-tune string and rejects one at +8 cents", () => {
    expect(feed(new Tuner(), midiToHz(40.03), null)).toMatchObject({ string: 6, inTune: true, locked: true });
    expect(feed(new Tuner(), midiToHz(40.08), null)).toMatchObject({ string: 6, inTune: false, locked: false });
  });
  it("measures against the string chosen by hand", () => {
    expect(feed(new Tuner(), midiToHz(64), 6).cents).toBeCloseTo(2400, 0);
  });
});

describe("calibration", () => {
  const clicks = Array.from({ length: 10 }, (_, i) => i * 0.6);
  it("computes the median and ignores a stray noise", () => {
    const onsets = clicks.map((c, i) => c + (i === 3 ? 0.31 : 0.08));
    expect(analyseCalibration(clicks, onsets)).toMatchObject({ ok: true, roundTripMs: 80 });
  });
  it("warns when the mic does not hear the clicks or the measurement drifts", () => {
    expect(analyseCalibration(clicks, [0.08])).toMatchObject({ ok: false, reason: "silent" });
    expect(analyseCalibration(clicks, clicks.map((c, i) => c + 0.05 + i * 0.03))).toMatchObject({ ok: false, reason: "unstable" });
  });
  it("with a visual metronome, only compensates the input", () => {
    expect(compensationSec({ roundTripMs: 80, outputMs: 30, metronomeSound: false })).toBeCloseTo(0.05);
    expect(compensationSec({ roundTripMs: 80, outputMs: 30, metronomeSound: true })).toBeCloseTo(0.08);
    expect(compensationSec({ roundTripMs: null, outputMs: 30, metronomeSound: true })).toBe(0);
  });
});
