import { hzToMidi, midiToHz } from "../domain/music";

export const LOWEST_MIDI = 38;
export const HIGHEST_MIDI = 84;
/** Harmonics compared per candidate, up to MAX_HZ. */
const HARMONICS = 14;
const MAX_HZ = 2500;

/**
 * Energy that appeared with the attack, so strings that were already ringing do not count.
 * Compares with the loudest neighbouring bin to tolerate small pitch drifts.
 */
export function noveltySpectrum(pre: Float32Array, post: Float32Array): Float32Array {
  const out = new Float32Array(post.length);
  for (let i = 0; i < post.length; i++) {
    const before = Math.max(pre[i], pre[i - 1] ?? 0, pre[i + 1] ?? 0);
    out[i] = Math.max(0, post[i] - before);
  }
  return out;
}

/** How well a note explains the spectrum, 0..1: share of energy on its harmonics, weighted by how many of the first three are present. */
export function salience(spectrum: Float32Array, binHz: number, midi: number): number {
  const f0 = midiToHz(midi);
  const to = Math.min(spectrum.length - 1, Math.ceil(MAX_HZ / binHz));
  let max = 0;
  for (let i = Math.floor(70 / binHz); i <= to; i++) max = Math.max(max, spectrum[i]);
  if (max === 0) return 0;
  // Ignore anything below 2 % of the peak: it is noise.
  const floor = max * 0.02;
  const energy = (i: number) => (spectrum[i] > floor ? spectrum[i] : 0);
  let total = 0;
  for (let i = Math.floor(70 / binHz); i <= to; i++) total += energy(i);
  let explained = 0;
  let present = 0;
  let counted = -1; // last bin added, so overlapping harmonics are not counted twice
  for (let h = 1; h <= HARMONICS && f0 * h <= MAX_HZ; h++) {
    const f = f0 * h;
    const half = Math.max(2 * binHz, f * 0.012);
    let peak = 0;
    for (let i = Math.max(counted + 1, Math.round((f - half) / binHz)); i <= Math.min(to, Math.round((f + half) / binHz)); i++) {
      explained += energy(i);
      peak = Math.max(peak, spectrum[i]);
      counted = i;
    }
    if (h <= 3 && peak > max * 0.06) present++;
  }
  return (explained / total) * (present / 3);
}

/** Share of energy on the odd harmonics. Close to 0 means the real note is an octave higher. */
function oddShare(spectrum: Float32Array, binHz: number, midi: number): number {
  const f0 = midiToHz(midi);
  const sums = [0, 0];
  for (let h = 1; h <= 8 && f0 * h <= MAX_HZ; h++) {
    const c = Math.round((f0 * h) / binHz);
    sums[h % 2] += Math.max(spectrum[c - 1], spectrum[c], spectrum[c + 1]);
  }
  return sums[1] / (sums[0] + sums[1] || 1);
}

/** Most likely note in the new energy, or null if none stands out. */
export function estimateNote(novelty: Float32Array, binHz: number, yin: { hz: number; confidence: number }): { midi: number; score: number } | null {
  let best = { midi: 0, score: 0 };
  for (let midi = LOWEST_MIDI; midi <= HIGHEST_MIDI; midi++) {
    const score = salience(novelty, binHz, midi);
    if (score > best.score) best = { midi, score };
  }
  if (best.score < 0.3) return null;
  // Octave check: the note below shares every even harmonic, so only its odd ones can tell them apart.
  const below = best.midi - 12;
  if (below >= LOWEST_MIDI && oddShare(novelty, binHz, below) > 0.2) best = { midi: below, score: best.score };
  // YIN is only trusted when the new energy backs it up. See docs/audio.md.
  if (yin.confidence > 0.7 && yin.hz > 0) {
    const midi = Math.round(hzToMidi(yin.hz));
    const score = salience(novelty, binHz, midi);
    if (score >= best.score * 0.55) return { midi, score };
  }
  return best;
}
