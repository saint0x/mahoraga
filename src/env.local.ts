import Database from "better-sqlite3";
import fs from "fs";
import path from "path";
import { KVClient } from "./storage/kv/client";
import { R2Client } from "./storage/r2/client";
import type { Env } from "./env.d";

const DATA_DIR = path.resolve("./data");
const DB_PATH = path.join(DATA_DIR, "mahoraga.db");

export function runMigrations(db: Database.Database): void {
  db.exec(
    "CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
  );

  const migrationsDir = path.resolve("./migrations");
  if (!fs.existsSync(migrationsDir)) return;

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  for (const file of files) {
    const applied = db
      .prepare("SELECT 1 FROM _migrations WHERE name = ?")
      .get(file);
    if (!applied) {
      const sql = fs.readFileSync(path.join(migrationsDir, file), "utf8");
      db.exec(sql);
      db.prepare(
        "INSERT INTO _migrations (name, applied_at) VALUES (?, ?)"
      ).run(file, new Date().toISOString());
      console.log(`Migration applied: ${file}`);
    }
  }
}

export function createLocalEnv(): Env {
  fs.mkdirSync(DATA_DIR, { recursive: true });

  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  runMigrations(db);

  return {
    DB: db,
    CACHE: new KVClient(),
    ARTIFACTS: new R2Client(),

    ALPACA_API_KEY: process.env.ALPACA_API_KEY ?? "",
    ALPACA_API_SECRET: process.env.ALPACA_API_SECRET ?? "",
    ALPACA_PAPER: process.env.ALPACA_PAPER ?? "true",
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    TWITTER_BEARER_TOKEN: process.env.TWITTER_BEARER_TOKEN,
    KILL_SWITCH_SECRET: process.env.KILL_SWITCH_SECRET ?? "default-secret-change-me",

    ENVIRONMENT: process.env.ENVIRONMENT ?? "development",
    FEATURE_LLM_RESEARCH: process.env.FEATURE_LLM_RESEARCH ?? "false",
    FEATURE_OPTIONS: process.env.FEATURE_OPTIONS ?? "false",

    DEFAULT_MAX_POSITION_PCT: process.env.DEFAULT_MAX_POSITION_PCT ?? "0.10",
    DEFAULT_MAX_NOTIONAL_PER_TRADE: process.env.DEFAULT_MAX_NOTIONAL_PER_TRADE ?? "5000",
    DEFAULT_MAX_DAILY_LOSS_PCT: process.env.DEFAULT_MAX_DAILY_LOSS_PCT ?? "0.02",
    DEFAULT_COOLDOWN_MINUTES: process.env.DEFAULT_COOLDOWN_MINUTES ?? "30",
    DEFAULT_MAX_OPEN_POSITIONS: process.env.DEFAULT_MAX_OPEN_POSITIONS ?? "10",
    DEFAULT_APPROVAL_TTL_SECONDS: process.env.DEFAULT_APPROVAL_TTL_SECONDS ?? "300",
  };
}
