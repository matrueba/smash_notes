import { z } from "zod";

const today = () => new Date().toISOString().slice(0, 10);

export type FieldError =
  | "nameRequired" | "nameTooLong" | "nicknameTooShort" | "nicknameTooLong" | "nicknameTaken" | "birthDateInvalid";
/** Checks at compile time that a zod message is a known code. */
const code = (error: FieldError) => error;

/**
 * Error messages are codes that the interface translates.
 * The birth date is stored instead of the age, so it never goes out of date.
 */
export const registerSchema = z.object({
  name: z.string().trim().min(1, code("nameRequired")).max(60, code("nameTooLong")),
  nickname: z.string().trim().min(2, code("nicknameTooShort")).max(20, code("nicknameTooLong")),
  birthDate: z.iso.date(code("birthDateInvalid")).refine((d) => d >= "1900-01-01" && d <= today(), code("birthDateInvalid")),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const settingsSchema = z.object({
  noteNaming: z.enum(["latin", "american"]),
  metronomeSound: z.boolean(),
  /** Total speaker -> microphone delay, in ms. null = not calibrated. */
  roundTripMs: z.number().min(0).max(1000).nullable(),
  /** Share of that delay caused by the audio output. */
  outputMs: z.number().min(0).max(1000),
});
export type Settings = z.infer<typeof settingsSchema>;
export const DEFAULT_SETTINGS: Settings = { noteNaming: "latin", metronomeSound: false, roundTripMs: null, outputMs: 0 };

export function ageFrom(birthDate: string, now = new Date()): number {
  const [y, m, d] = birthDate.split("-").map(Number);
  const beforeBirthday = now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d);
  return now.getFullYear() - y - (beforeBirthday ? 1 : 0);
}
