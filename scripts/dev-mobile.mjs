import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import qrcode from "qrcode-terminal";

function isPrivateLan(ip) {
  return (
    ip.startsWith("192.168.") ||
    ip.startsWith("10.") ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip)
  );
}

function getLanAddresses() {
  const all = [];
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal) all.push(entry.address);
    }
  }
  const unique = Array.from(new Set(all));
  const lan = unique.filter(isPrivateLan);
  // Если есть обычные домашние адреса (192.168.x.x, 10.x, 172.16–31.x),
  // показываем только их, отсекая VPN/виртуальные адаптеры (Radmin, Meta и т.п.).
  return lan.length > 0 ? lan : unique;
}

function isPortFree(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, "0.0.0.0");
  });
}

async function pickPort() {
  const explicit = Number(process.env.PORT);
  if (Number.isInteger(explicit) && explicit > 0) return explicit;
  for (let port = 3000; port <= 3010; port += 1) {
    if (await isPortFree(port)) return port;
  }
  throw new Error("Нет свободного порта в диапазоне 3000–3010. Освободи порт или задай PORT=...");
}

const port = await pickPort();
const addresses = getLanAddresses();
const urls = addresses.map((ip) => `http://${ip}:${port}`);

console.log("");
console.log("──────────────────────────────────────────────────────────────");
console.log("  Соберёмся · запуск для проверки на телефоне");
console.log("──────────────────────────────────────────────────────────────");
console.log(`  На компьютере:  http://localhost:${port}`);
if (urls.length > 0) {
  console.log("  На телефоне (тот же Wi-Fi):");
  for (const url of urls) console.log(`    ${url}`);
  console.log("");
  console.log("  Наведи камеру телефона на QR-код:");
  qrcode.generate(urls[0], { small: true });
  console.log("  Если страница не открывается:");
  console.log("   1) телефон и компьютер должны быть в одной Wi-Fi сети;");
  console.log("   2) разреши Node.js доступ в частную сеть в брандмауэре Windows;");
  console.log("   3) если Wi-Fi изолирует устройства — включи точку доступа на ПК");
  console.log("      или используй туннель (см. README, раздел «Проверка на телефоне»).");
} else {
  console.log("  LAN-адрес не найден: подключи компьютер к Wi-Fi или задай туннель (см. README).");
}
console.log("  Изменения кода подхватываются автоматически — обновлять вручную не нужно.");
console.log("  Остановить сервер: Ctrl+C");
console.log("──────────────────────────────────────────────────────────────");
console.log("");

const nextBin = path.join(process.cwd(), "node_modules", "next", "dist", "bin", "next");
const child = spawn(
  process.execPath,
  [nextBin, "dev", "--hostname", "0.0.0.0", "--port", String(port)],
  { stdio: "inherit", env: process.env },
);

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
