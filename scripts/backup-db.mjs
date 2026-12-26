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

function copyDirRecursive(source, target) {
  fs.mkdirSync(target, { recursive: true });
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    if (entry.isDirectory()) copyDirRecursive(from, to);
    else fs.copyFileSync(from, to);
  }
}

function removeDirRecursive(dir) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const target = path.join(dir, entry.name);
    if (entry.isDirectory()) removeDirRecursive(target);
    else fs.unlinkSync(target);
  }
  fs.rmdirSync(dir);
}

// Загруженные аватары лежат файлами вне SQLite — копируем их вместе с базой.
const uploadsDir = path.resolve(process.env.UPLOAD_DIR?.trim() || "./data/uploads");
let uploadsBackupPath = null;
if (fs.existsSync(uploadsDir)) {
  uploadsBackupPath = path.join(backupDir, `uploads-${stamp}`);
  copyDirRecursive(uploadsDir, uploadsBackupPath);
  const uploadCopies = fs
    .readdirSync(backupDir)
    .filter((name) => /^uploads-/.test(name))
    .sort()
    .reverse();
  for (const old of uploadCopies.slice(14)) {
    removeDirRecursive(path.join(backupDir, old));
  }
}

console.log(`Резервная копия создана: ${targetPath}`);
if (uploadsBackupPath) console.log(`Копия загрузок создана: ${uploadsBackupPath}`);
