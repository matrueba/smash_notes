/** Pure music theory: notes, strings and conversions. No UI or audio dependencies. */

/** Note names follow the user's setting, not the interface language. */
export type NoteNaming = "latin" | "american";
export type StringNumber = 1 | 2 | 3 | 4 | 5 | 6;

const NAMES: Record<NoteNaming, readonly string[]> = {
  latin: ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"],
  american: ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"],
};

/** Standard tuning, as MIDI numbers. String 1 is the highest. */
export const OPEN_STRINGS: Record<StringNumber, number> = { 1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40 };
export const STRING_NUMBERS: readonly StringNumber[] = [1, 2, 3, 4, 5, 6];

export const midiToHz = (midi: number) => 440 * 2 ** ((midi - 69) / 12);
export const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440);
/** Deviation in cents (hundredths of a semitone). Negative = flat. */
export const centsBetween = (hz: number, targetMidi: number) => (hzToMidi(hz) - targetMidi) * 100;
export const noteName = (midi: number, naming: NoteNaming = "latin") =>
  NAMES[naming][((Math.round(midi) % 12) + 12) % 12];
export const fretMidi = (string: StringNumber, fret: number) => OPEN_STRINGS[string] + fret;

/** Open string whose pitch is closest to the given frequency. */
export function nearestString(hz: number): StringNumber {
  return STRING_NUMBERS.reduce((best, s) =>
    Math.abs(centsBetween(hz, OPEN_STRINGS[s])) < Math.abs(centsBetween(hz, OPEN_STRINGS[best])) ? s : best,
  );
}
