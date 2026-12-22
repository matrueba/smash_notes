import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import * as schema from "./schema";

// Kept on globalThis so hot reloading in development reuses the same connection.
const store = globalThis as unknown as { smashDb?: BetterSQLite3Database<typeof schema> };

/** Opens the database on first use and applies any pending migration. */
export function db() {
  if (!store.smashDb) {
    const file = process.env.SMASH_DB_PATH ?? path.join(process.cwd(), "data", "smashnotes.db");
    mkdirSync(path.dirname(file), { recursive: true });
    const sqlite = new Database(file);
    sqlite.pragma("journal_mode = WAL");
    sqlite.pragma("foreign_keys = ON");
    const instance = drizzle(sqlite, { schema });
    migrate(instance, { migrationsFolder: path.join(process.cwd(), "drizzle") });
    store.smashDb = instance;
  }
  return store.smashDb;
}
