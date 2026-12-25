import { describe, expect, it } from "vitest";
import { THEME_IDS, resolveTheme } from "@/lib/constants";

describe("личная тема оформления", () => {
  it("по умолчанию включает первый дизайн — clean-blue", () => {
    expect(resolveTheme(undefined)).toBe("clean-blue");
    expect(resolveTheme(null)).toBe("clean-blue");
    expect(resolveTheme("")).toBe("clean-blue");
    expect(resolveTheme("unknown-theme")).toBe("clean-blue");
  });

  it("принимает только темы из списка", () => {
    for (const themeId of THEME_IDS) {
      expect(resolveTheme(themeId)).toBe(themeId);
    }
    expect(THEME_IDS[0]).toBe("clean-blue");
  });
});
