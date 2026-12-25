import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { MIGRATIONS } from "./migrations";

export type Db = Database.Database;

declare global {
  var __soberyomsyaDb: { path: string; db: Db } | undefined;
}

export function resolveDbPath(): string {
  const configured = process.env.DATABASE_PATH?.trim() || path.join("data", "app.db");
  if (configured === ":memory:") return configured;
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), configured);
}

export function runMigrations(db: Db): void {
  const current = db.pragma("user_version", { simple: true }) as number;
  for (const migration of MIGRATIONS) {
    if (migration.version <= current) continue;
    const apply = db.transaction(() => {
      db.exec(migration.sql);
      db.pragma(`user_version = ${migration.version}`);
    });
    apply();
  }
}

export function createDb(filename: string = ":memory:"): Db {
  if (filename !== ":memory:") {
    fs.mkdirSync(path.dirname(filename), { recursive: true });
  }
  const db = new Database(filename);
  db.pragma("foreign_keys = ON");
  db.pragma("busy_timeout = 5000");
  if (filename !== ":memory:") {
    db.pragma("journal_mode = WAL");
    db.pragma("synchronous = NORMAL");
  }
  runMigrations(db);
  return db;
}

export function getDb(): Db {
  const dbPath = resolveDbPath();
  if (globalThis.__soberyomsyaDb?.path === dbPath) {
    return globalThis.__soberyomsyaDb.db;
  }
  const db = createDb(dbPath);
  globalThis.__soberyomsyaDb = { path: dbPath, db };
  return db;
}
