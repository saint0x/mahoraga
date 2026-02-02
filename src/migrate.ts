import Database from "better-sqlite3";
import fs from "fs";
import path from "path";

const DATA_DIR = path.resolve("./data");
const DB_PATH = path.join(DATA_DIR, "mahoraga.db");

fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(
  "CREATE TABLE IF NOT EXISTS _migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)"
);

const migrationsDir = path.resolve("./migrations");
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
    console.log(`Applied: ${file}`);
  } else {
    console.log(`Skipped (already applied): ${file}`);
  }
}

console.log("Migrations complete.");
db.close();
