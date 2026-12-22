import type { AudioBackend } from "./backend";
import { estimateNote, noveltySpectrum } from "./note-estimator";

/** Samples per block. Must match HOP in public/worklets/capture.js. */
export const HOP = 512;
/** Short frame to place attacks in time; long frame to resolve low notes. */
const FLUX_FRAME = 1024;
const PITCH_FRAME = 4096;
const BUFFER = PITCH_FRAME * 4;
/** Minimum gap between attacks. */
const REFRACTORY_SEC = 0.09;
/** Anything quieter is treated as silence. */
const GATE_DB = -58;

/** Times are in AudioContext seconds. `note` arrives after its `onset` but carries the time of the attack. */
export type AudioEvent =
  | { type: "level"; time: number; db: number }
  | { type: "pitch"; time: number; hz: number; confidence: number }
  | { type: "onset"; time: number }
  | { type: "note"; time: number; midi: number; db: number };

const rmsDb = (x: Float32Array) => {
  let sum = 0;
  for (const v of x) sum += v * v;
  return 10 * Math.log10(sum / x.length + 1e-12);
};

/** Turns audio blocks into events. Pure logic: it runs the same in the worker and in the tests. */
export class AudioPipeline {
  /** The latest BUFFER samples, newest at the end. */
  private buffer = new Float32Array(BUFFER);
  private total = 0;
  private spectra: Float32Array[] = [];
  private fluxHistory: number[] = [];
  private lastOnset = -Infinity;
  /** Attacks waiting for enough audio after them to identify the note. */
  private pending: { sample: number; time: number }[] = [];

  constructor(private backend: AudioBackend, private sampleRate: number) {}

  /** @param endTime Time of the last sample in the block, in AudioContext seconds. */
  push(block: Float32Array, endTime: number): AudioEvent[] {
    this.buffer.copyWithin(0, HOP);
    this.buffer.set(block, BUFFER - HOP);
    this.total += HOP;

    const events: AudioEvent[] = [];
    const recent = this.last(FLUX_FRAME);
    const db = rmsDb(recent);
    events.push({ type: "level", time: endTime, db });

    const onsetTime = this.detectOnset(recent, db, endTime);
    if (onsetTime !== null) {
      events.push({ type: "onset", time: onsetTime });
      this.pending.push({ sample: this.total - Math.round((endTime - onsetTime) * this.sampleRate), time: onsetTime });
    }

    while (this.pending.length && this.total >= this.pending[0].sample + PITCH_FRAME) {
      const note = this.resolveNote(this.pending.shift()!);
      if (note) events.push(note);
    }

    // Continuous pitch for the tuner, every third block to save work.
    if ((this.total / HOP) % 3 === 0 && this.total >= PITCH_FRAME) {
      const frame = this.last(PITCH_FRAME);
      if (rmsDb(frame) > GATE_DB) events.push({ type: "pitch", time: endTime, ...this.backend.pitch(frame) });
    }
    return events;
  }

  private last(n: number) { return this.buffer.slice(BUFFER - n); }

  /** Slice starting at an absolute sample position, counted since the beginning. */
  private range(start: number, length: number) {
    const from = BUFFER - (this.total - start);
    return this.buffer.slice(Math.max(0, from), Math.max(0, from) + length);
  }

  /** Spectral flux against an adaptive threshold (recent median). Returns the time of the attack or null. */
  private detectOnset(frame: Float32Array, db: number, endTime: number): number | null {
    const spectrum = this.backend.spectrum(frame).map((m) => Math.log1p(1000 * m));
    // Compare with two blocks ago: consecutive frames overlap by half.
    const previous = this.spectra[0];
    this.spectra.push(spectrum);
    if (this.spectra.length > 2) this.spectra.shift();
    if (!previous || this.spectra.length < 2) return null;

    let flux = 0;
    for (let i = 1; i < spectrum.length; i++) flux += Math.max(0, spectrum[i] - previous[i]);
    flux /= spectrum.length;

    const sorted = [...this.fluxHistory].sort((a, b) => a - b);
    const median = sorted[sorted.length >> 1] ?? 0;
    this.fluxHistory.push(flux);
    if (this.fluxHistory.length > 24) this.fluxHistory.shift();

    const time = endTime - HOP / this.sampleRate;
    if (db < GATE_DB || flux < 0.05 + median * 2.5 || time - this.lastOnset < REFRACTORY_SEC) return null;
    this.lastOnset = time;
    return time;
  }

  /** Compares the spectrum before and after the attack. See docs/audio.md. */
  private resolveNote({ sample, time }: { sample: number; time: number }): AudioEvent | null {
    const post = this.range(sample, PITCH_FRAME);
    const pre = this.range(sample - PITCH_FRAME - HOP, PITCH_FRAME);
    const novelty = noveltySpectrum(this.backend.spectrum(pre, PITCH_FRAME), this.backend.spectrum(post, PITCH_FRAME));
    const note = estimateNote(novelty, this.sampleRate / (PITCH_FRAME * 2), this.backend.pitch(post));
    return note && { type: "note", time, midi: note.midi, db: rmsDb(post) };
  }
}
