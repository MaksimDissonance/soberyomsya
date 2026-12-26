import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";

const sourcePath = path.resolve(process.env.DATABASE_PATH?.trim() || "./data/app.db");
if (!fs.existsSync(sourcePath)) {
  console.error(`База данных не найдена: ${sourcePath}`);
  process.exit(1);
}

const backupDir = path.resolve(process.env.BACKUP_DIR?.trim() || "./backups");
fs.mkdirSync(backupDir, { recursive: true });

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const targetPath = path.join(backupDir, `app-${stamp}.db`);

const db = new Database(sourcePath, { readonly: true, fileMustExist: true });
try {
  await db.backup(targetPath);
} finally {
  db.close();
}

// Храним последние 14 копий, чтобы не занимать диск.
const copies = fs
  .readdirSync(backupDir)
  .filter((name) => /^app-.*\.db$/.test(name))
  .sort()
  .reverse();
for (const old of copies.slice(14)) {
  fs.unlinkSync(path.join(backupDir, old));
}

console.log(`Резервная копия создана: ${targetPath}`);
