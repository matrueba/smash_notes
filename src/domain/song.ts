import { z } from "zod";

/** Keys used in song.json. Their visible names are under "instruments" in messages/<locale>/ui.json. */
export const INSTRUMENTS = ["guitarra", "bajo", "bateria", "piano", "voz"] as const;
export type Instrument = (typeof INSTRUMENTS)[number];

/** Format of songs/<id>/song.json. The audio (song.mp3) is optional and sits in the same folder. */
export const songSchema = z.object({
  schemaVersion: z.literal(1),
  title: z.string().min(1),
  artist: z.string().min(1),
  genre: z.string().min(1),
  year: z.number().int(),
  instruments: z.array(z.enum(INSTRUMENTS)).min(1),
  /** Reserved: thumbnail and video. */
  thumbnail: z.string().optional(),
  hasVideo: z.boolean().default(false),
  /** true while there is only metadata and the song cannot be played. */
  mock: z.boolean().default(false),
});
export type Song = z.infer<typeof songSchema> & { id: string; hasAudio: boolean };

export interface SongFilters { title: string; artist: string; genre: string; year: string; instrument: string }
export const EMPTY_FILTERS: SongFilters = { title: "", artist: "", genre: "", year: "", instrument: "" };

/** Strips accents and case, so "cafe" matches "Café". */
const norm = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** Empty filters match everything. */
export const filterSongs = (songs: readonly Song[], f: SongFilters) =>
  songs.filter((s) =>
    norm(s.title).includes(norm(f.title)) &&
    norm(s.artist).includes(norm(f.artist)) &&
    (!f.genre || s.genre === f.genre) &&
    (!f.year || String(s.year) === f.year) &&
    (!f.instrument || s.instruments.includes(f.instrument as Instrument)),
  );
