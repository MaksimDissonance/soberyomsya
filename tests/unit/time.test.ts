import { describe, expect, it } from "vitest";
import {
  addDaysToDateString,
  formatCardDate,
  formatFullDate,
  formatMessageTime,
  isValidDateString,
  localDateRangeToUtc,
  localDateTimeToUtc,
} from "@/lib/time";

describe("time utilities", () => {
  it("конвертирует московское местное время в UTC", () => {
    const utc = localDateTimeToUtc("2026-12-27", "19:00", "Europe/Moscow");
    expect(utc?.toISOString()).toBe("2026-12-27T16:00:00.000Z");
  });

  it("отклоняет несуществующие даты и время", () => {
    expect(isValidDateString("2026-02-31")).toBe(false);
    expect(isValidDateString("2026-12-27")).toBe(true);
    expect(localDateTimeToUtc("2026-02-31", "19:00", "Europe/Moscow")).toBeNull();
    expect(localDateTimeToUtc("2026-12-27", "25:00", "Europe/Moscow")).toBeNull();
  });

  it("отклоняет время, которого не существует из-за перехода на летнее время", () => {
    expect(localDateTimeToUtc("2026-03-29", "02:30", "Europe/Berlin")).toBeNull();
    expect(localDateTimeToUtc("2026-03-29", "03:30", "Europe/Berlin")?.toISOString()).toBe(
      "2026-03-29T01:30:00.000Z",
    );
  });

  it("строит границы дня в UTC с учётом часового пояса и перехода на летнее время", () => {
    expect(localDateRangeToUtc("2026-12-27", "Europe/Moscow")).toEqual({
      start: "2026-12-26T21:00:00.000Z",
      end: "2026-12-27T21:00:00.000Z",
    });
    const berlin = localDateRangeToUtc("2026-03-29", "Europe/Berlin");
    expect(berlin?.start).toBe("2026-03-28T23:00:00.000Z");
    expect(berlin?.end).toBe("2026-03-29T22:00:00.000Z");
    expect(addDaysToDateString("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("форматирует даты и время сообщений по-русски", () => {
    const iso = "2026-12-27T16:00:00.000Z";
    expect(formatCardDate(iso, "Europe/Moscow")).toBe("27 дек, вс · 19:00");
    expect(formatFullDate(iso, "Europe/Moscow")).toContain("Воскресенье, 27 декабря 2026");
    expect(formatMessageTime(iso, "Europe/Moscow", new Date("2026-12-27T18:00:00.000Z"))).toBe(
      "19:00",
    );
    expect(formatMessageTime(iso, "Europe/Moscow", new Date("2026-12-28T08:00:00.000Z"))).toBe(
      "вчера, 19:00",
    );
    expect(formatMessageTime(iso, "Europe/Moscow", new Date("2026-12-30T08:00:00.000Z"))).toBe(
      "27 дек, 19:00",
    );
  });
});
