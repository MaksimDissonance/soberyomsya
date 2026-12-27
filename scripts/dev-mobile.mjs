import http from "node:http";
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

function isPortOpen(host, port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port });
    let settled = false;
    const finish = (open) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(400);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });
}

async function isPortFree(port) {
  // Проверяем и IPv4, и IPv6: на Windows другой сервер может занять только ::1/::,
  // и тогда localhost в браузере откроет чужое приложение вместо нашего.
  if (await isPortOpen("127.0.0.1", port)) return false;
  if (await isPortOpen("::1", port)) return false;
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

function openInBrowser(url) {
  let command = "xdg-open";
  let args = [url];
  if (process.platform === "win32") {
    command = "cmd";
    args = ["/c", "start", "", url];
  } else if (process.platform === "darwin") {
    command = "open";
  }
  try {
    const child = spawn(command, args, { detached: true, stdio: "ignore" });
    child.on("error", () => undefined);
    child.unref();
  } catch {
    // Если браузер не открылся, адрес всё равно напечатан в консоли.
  }
}

const port = await pickPort();
const addresses = getLanAddresses();
const localUrl = `http://127.0.0.1:${port}`;
const urls = addresses.map((ip) => `http://${ip}:${port}`);
const shouldOpenBrowser = process.env.OPEN_BROWSER === "1" || process.argv.includes("--open");

console.log("");
console.log("──────────────────────────────────────────────────────────────");
console.log("  Соберёмся · запуск для проверки на компьютере и телефоне");
console.log("──────────────────────────────────────────────────────────────");
console.log(`  На компьютере:  ${localUrl}`);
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

if (shouldOpenBrowser) {
  let attempts = 0;
  const tryOpen = () => {
    if (attempts >= 120) return;
    attempts += 1;
    let settled = false;
    const retry = () => {
      if (settled) return;
      settled = true;
      setTimeout(tryOpen, 500);
    };
    const request = http.get(`${localUrl}/api/health`, (response) => {
      response.resume();
      if (settled) return;
      if (response.statusCode === 200) {
        settled = true;
        openInBrowser(localUrl);
      } else {
        retry();
      }
    });
    request.once("error", retry);
    request.setTimeout(800, () => request.destroy(new Error("timeout")));
  };
  setTimeout(tryOpen, 500);
}

child.on("exit", (code, signal) => {
  if (signal) process.kill(process.pid, signal);
  else process.exit(code ?? 0);
});
