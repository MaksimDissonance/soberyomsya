import { describe, expect, it } from "vitest";
import { isKnownYmGoal, isValidYmCounterId, YM_GOALS } from "@/lib/analytics";
import { extractUtm, withUtm } from "@/lib/utm";

describe("Яндекс.Метрика", () => {
  it("принимает только числовой номер счётчика разумной длины", () => {
    expect(isValidYmCounterId("12345678")).toBe(true);
    expect(isValidYmCounterId(" 987654 ")).toBe(true);
    expect(isValidYmCounterId("")).toBe(false);
    expect(isValidYmCounterId("123")).toBe(false);
    expect(isValidYmCounterId("abc12345")).toBe(false);
    expect(isValidYmCounterId("1234567890123")).toBe(false);
    expect(isValidYmCounterId("<script>")).toBe(false);
  });

  it("знает только объявленные цели", () => {
    expect(isKnownYmGoal(YM_GOALS.registration)).toBe(true);
    expect(isKnownYmGoal("join_activity")).toBe(true);
    expect(isKnownYmGoal("create_activity")).toBe(true);
    expect(isKnownYmGoal("share_activity")).toBe(true);
    expect(isKnownYmGoal("purchase")).toBe(false);
    expect(isKnownYmGoal(null)).toBe(false);
  });
});

describe("UTM-метки", () => {
  it("достаёт известные метки, обрезает пробелы и игнорирует пустые", () => {
    expect(
      extractUtm({
        utm_source: " vk ",
        utm_medium: ["social", "ignored"],
        utm_campaign: "",
        utm_term: "настолки",
        other: "x",
      }),
    ).toEqual({
      utm_source: "vk",
      utm_medium: "social",
      utm_term: "настолки",
    });
  });

  it("добавляет метки к пути, сохраняет существующие параметры и якорь", () => {
    expect(withUtm("/board-games", { utm_source: "vk" })).toBe(
      "/board-games?utm_source=vk",
    );
    expect(
      withUtm("/activities/new?kind=meetup&category=board_games#form", {
        utm_source: "vk",
        utm_campaign: "launch",
      }),
    ).toBe(
      "/activities/new?kind=meetup&category=board_games&utm_source=vk&utm_campaign=launch#form",
    );
  });

  it("не перезаписывает уже существующие метки и возвращает путь без изменений при пустых UTM", () => {
    expect(
      withUtm("/signup?utm_source=max", { utm_source: "vk", utm_medium: "chat" }),
    ).toBe("/signup?utm_source=max&utm_medium=chat");
    expect(withUtm("/#meetings", {})).toBe("/#meetings");
  });
});
