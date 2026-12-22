import { createRequire } from "node:module";
import { midiToHz } from "../src/domain/music";
import { createEssentiaBackend } from "../src/audio/essentia-engine/essentia-backend";
import { AudioPipeline, HOP, type AudioEvent } from "../src/audio/pipeline";

const require = createRequire(import.meta.url);
export const SR = 48000;

/** Repeatable random numbers, so the tests always hear the same signal. */
export function rng(seed: number) {
  return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
}

/** Plucked string (Karplus-Strong with fractional delay). */
export function pluck(midi: number, seconds: number, gain = 0.3, seed = 7): Float32Array {
  const random = rng(seed);
  const period = SR / midiToHz(midi);
  const n = Math.floor(period - 0.5);
  const frac = period - 0.5 - n;
  const exc = Float32Array.from({ length: n }, () => random() * 2 - 1);
  for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) exc[i] = (exc[i] + exc[i - 1]) / 2;
  const out = new Float32Array(Math.round(seconds * SR));
  const at = (i: number) => (i < 0 ? 0 : out[i]);
  for (let i = 0; i < out.length; i++) {
    const d = i - n;
    out[i] = i < n ? exc[i] * gain : 0.997 * (((1 - frac) * (at(d) + at(d - 1))) / 2 + (frac * (at(d - 1) + at(d - 2))) / 2);
  }
  // Short fade-out: an abrupt cut would sound like another attack.
  const fade = Math.round(0.015 * SR);
  for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
  return out;
}

/** Places several plucks on one track with some background noise. */
export function mix(seconds: number, parts: { at: number; midi: number; gain?: number; dur?: number }[], noise = 0.0005) {
  const random = rng(3);
  const out = Float32Array.from({ length: Math.round(seconds * SR) }, () => (random() * 2 - 1) * noise);
  parts.forEach((p, k) => {
    const s = pluck(p.midi, p.dur ?? 2, p.gain, 11 + k);
    const o = Math.round(p.at * SR);
    for (let i = 0; i < s.length && o + i < out.length; i++) out[o + i] += s[i];
  });
  return out;
}

/** Runs a signal through the real pipeline, with essentia.js, block by block. */
export function run(signal: Float32Array): AudioEvent[] {
  const wasm = require("essentia.js/dist/essentia-wasm.umd.js");
  const Essentia = require("essentia.js/dist/essentia.js-core.umd.js");
  const p = new AudioPipeline(createEssentiaBackend(Essentia, wasm.EssentiaWASM ?? wasm, SR), SR);
  const events: AudioEvent[] = [];
  for (let i = 0; i + HOP <= signal.length; i += HOP) events.push(...p.push(signal.slice(i, i + HOP), (i + HOP) / SR));
  return events;
}
export const notesOf = (e: AudioEvent[]) => e.filter((x) => x.type === "note");
