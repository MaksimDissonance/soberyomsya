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
