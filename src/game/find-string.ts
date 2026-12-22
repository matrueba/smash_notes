import { STRING_NUMBERS, type StringNumber } from "../domain/music";

/** Random sequence that never repeats a string twice in a row. */
export function randomStrings(count: number, random: () => number = Math.random): StringNumber[] {
  const out: StringNumber[] = [];
  while (out.length < count) {
    const options = STRING_NUMBERS.filter((s) => s !== out.at(-1));
    out.push(options[Math.min(options.length - 1, Math.floor(random() * options.length))]);
  }
  return out;
}
