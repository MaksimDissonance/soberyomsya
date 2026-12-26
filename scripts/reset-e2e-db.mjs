import fs from "node:fs";
import path from "node:path";

const dataDir = path.resolve(process.cwd(), "data");
fs.mkdirSync(dataDir, { recursive: true });

// unlinkSync, а не rmSync: на Windows в папках OneDrive rmSync может вернуть
// управление, фактически не удалив файл (проверено на Node 24).
for (const suffix of ["", "-wal", "-shm"]) {
  const file = path.join(dataDir, `e2e.db${suffix}`);
  try {
    fs.unlinkSync(file);
    console.log(`Удалён файл тестовой БД: ${path.relative(process.cwd(), file)}`);
  } catch (error) {
    if (error?.code !== "ENOENT") throw error;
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

const uploadsDir = path.join(dataDir, "e2e-uploads");
removeDirRecursive(uploadsDir);
console.log("Очищена папка тестовых загрузок: data/e2e-uploads");
