import "server-only";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { songSchema, type Song } from "@/domain/song";

/** The songs/ folder is the source of truth. A malformed song is skipped with a warning. The locale only affects sorting. */
export async function loadSongs(locale: string): Promise<Song[]> {
  const root = path.join(process.cwd(), "songs");
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  const songs = await Promise.all(
    entries.filter((e) => e.isDirectory()).map(async ({ name }): Promise<Song[]> => {
      try {
        const data = songSchema.parse(JSON.parse(await readFile(path.join(root, name, "song.json"), "utf8")));
        return [{ ...data, id: name, hasAudio: existsSync(path.join(root, name, "song.mp3")) }];
      } catch (error) {
        console.warn(`Song skipped (${name}):`, error);
        return [];
      }
    }),
  );
  return songs.flat().sort((a, b) => a.title.localeCompare(b.title, locale));
}
