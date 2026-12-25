import os from "node:os";
import type { NextConfig } from "next";

/**
 * Телефон открывает dev-сервер не с localhost, а с LAN-адреса компьютера
 * (например, http://192.168.1.10:3000). Next.js в dev-режиме разрешает такие
 * origin-ы только из списка allowedDevOrigins, иначе блокирует HMR и чанки.
 */
function getAllowedDevOrigins(): string[] {
  const origins = new Set<string>(["*.trycloudflare.com", "*.loca.lt", "*.local"]);
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const entry of entries ?? []) {
      if (entry.family === "IPv4" && !entry.internal) {
        origins.add(entry.address);
      }
    }
  }
  return Array.from(origins);
}

const nextConfig: NextConfig = {
  allowedDevOrigins: getAllowedDevOrigins(),
  serverExternalPackages: ["better-sqlite3"],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
