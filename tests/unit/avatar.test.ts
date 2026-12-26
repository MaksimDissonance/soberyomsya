import { describe, expect, it } from "vitest";
import {
  avatarImageUrl,
  avatarSvg,
  DEFAULT_AVATAR_CONFIG,
  encodeAvatarConfigParam,
  parseAvatarConfigParam,
} from "@/lib/avatar";

describe("URL и SVG аватара", () => {
  it("кодирует и декодирует конфигурацию без потерь", () => {
    const encoded = encodeAvatarConfigParam(DEFAULT_AVATAR_CONFIG);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(parseAvatarConfigParam(encoded)).toEqual(DEFAULT_AVATAR_CONFIG);
    expect(parseAvatarConfigParam("")).toBeNull();
    expect(parseAvatarConfigParam("<script>")).toBeNull();
    expect(parseAvatarConfigParam("not-base64-json")).toBeNull();
  });

  it("строит короткий URL API и отдаёт SVG", () => {
    const url = avatarImageUrl(DEFAULT_AVATAR_CONFIG, "user-1");
    expect(url.startsWith("/api/avatar?")).toBe(true);
    expect(url).toContain("s=user-1");
    expect(url.length).toBeLessThan(400);

    const svg = avatarSvg(DEFAULT_AVATAR_CONFIG, "user-1");
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.length).toBeGreaterThan(500);
  });
});
