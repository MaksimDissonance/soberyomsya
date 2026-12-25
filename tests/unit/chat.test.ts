import { describe, expect, it } from "vitest";
import {
  cancelActivity,
  createActivity,
  getActivityDetails,
  joinActivity,
  leaveActivity,
} from "@/lib/activities/service";
import {
  listMessagesAfter,
  listRecentMessages,
  sendMessage,
} from "@/lib/chat/service";
import { blockUser, unblockUser } from "@/lib/social/blocks";
import {
  AFTER_START,
  expectAppError,
  makeDb,
  makeUser,
  meetingRaw,
  NOW,
} from "./helpers";

describe("чат активности", () => {
  it("доступен только участникам: чтение, отправка, trim и лимиты длины", async () => {
    const db = makeDb();
    const anna = await makeUser(db, { name: "Аня" });
    const boris = await makeUser(db, { name: "Борис" });
    const carol = await makeUser(db, { name: "Каролина" });
    const id = createActivity(db, anna, meetingRaw({ maxParticipants: "4" }), NOW);
    joinActivity(db, boris, id, NOW);

    const message = sendMessage(db, boris, id, "  Привет! Возьму «Каркассон».  ", NOW);
    expect(message.body).toBe("Привет! Возьму «Каркассон».");
    expect(message.author).toMatchObject({ id: boris, displayName: "Борис" });
    expect(message.timeLabel).toBe("15:00");
    expect(message.id).toBeGreaterThan(0);

    expect(listRecentMessages(db, anna, id, NOW).map((item) => item.body)).toEqual([
      "Привет! Возьму «Каркассон».",
    ]);
    expect(listRecentMessages(db, boris, id, NOW)).toHaveLength(1);

    expectAppError(() => listRecentMessages(db, carol, id, NOW), "FORBIDDEN", "только участникам");
    expectAppError(() => listMessagesAfter(db, carol, id, 0, NOW), "FORBIDDEN");
    expectAppError(() => sendMessage(db, carol, id, "Можно с вами?", NOW), "FORBIDDEN");
    expectAppError(() => listRecentMessages(db, null, id, NOW), "UNAUTHENTICATED");
    expectAppError(() => sendMessage(db, null, id, "Привет", NOW), "UNAUTHENTICATED");
    expectAppError(() => listRecentMessages(db, anna, "missing-id", NOW), "NOT_FOUND");

    const empty = expectAppError(() => sendMessage(db, anna, id, "   ", NOW), "VALIDATION");
    expect(empty.fieldErrors?.body).toBeTruthy();
    const tooLong = expectAppError(
      () => sendMessage(db, anna, id, "а".repeat(1001), NOW),
      "VALIDATION",
    );
    expect(tooLong.fieldErrors?.body).toBeTruthy();
    expect(sendMessage(db, anna, id, "а".repeat(1000), NOW).body).toHaveLength(1000);

    leaveActivity(db, boris, id, NOW);
    expectAppError(() => listRecentMessages(db, boris, id, NOW), "FORBIDDEN");
    expectAppError(() => sendMessage(db, boris, id, "Я ещё тут?", NOW), "FORBIDDEN");
    expect(listRecentMessages(db, anna, id, NOW)).toHaveLength(2);
  });

  it("после начала встречи чат остаётся доступен для чтения и записи", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, id, NOW);
    sendMessage(db, boris, id, "До встречи вечером!", NOW);

    const afterStart = getActivityDetails(db, id, boris, AFTER_START);
    expect(afterStart?.viewer.canPost).toBe(true);
    const reply = sendMessage(db, anna, id, "Уже на месте, ищите у окна", AFTER_START);
    expect(reply.timeLabel).toBe("19:00");
    expect(listRecentMessages(db, boris, id, AFTER_START).map((item) => item.body)).toEqual([
      "До встречи вечером!",
      "Уже на месте, ищите у окна",
    ]);
    const poll = listMessagesAfter(db, anna, id, 0, AFTER_START);
    expect(poll.canPost).toBe(true);
    expect(poll.readOnlyReason).toBeNull();
  });

  it("после отмены чат доступен участникам только для чтения", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const carol = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, id, NOW);
    sendMessage(db, boris, id, "Успели договориться", NOW);

    cancelActivity(db, anna, id, NOW);
    expect(listRecentMessages(db, anna, id, NOW).map((item) => item.body)).toEqual([
      "Успели договориться",
    ]);
    expect(listRecentMessages(db, boris, id, NOW)).toHaveLength(1);
    const pollAfterCancel = listMessagesAfter(db, anna, id, 0, NOW);
    expect(pollAfterCancel.canPost).toBe(false);
    expect(pollAfterCancel.readOnlyReason).toBe("cancelled");
    expectAppError(
      () => sendMessage(db, anna, id, "Ещё одно сообщение", NOW),
      "FORBIDDEN",
      "только для чтения",
    );
    expectAppError(
      () => sendMessage(db, boris, id, "Ещё одно сообщение", NOW),
      "FORBIDDEN",
      "только для чтения",
    );
    expectAppError(() => listRecentMessages(db, carol, id, NOW), "FORBIDDEN");
  });

  it("догружает сообщения после id и отдаёт последние 100 в хронологическом порядке", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw(), NOW);
    const first = sendMessage(db, anna, id, "Сообщение 1", NOW);
    const second = sendMessage(db, anna, id, "Сообщение 2", NOW);
    const third = sendMessage(db, anna, id, "Сообщение 3", NOW);

    expect(listMessagesAfter(db, anna, id, 0, NOW).messages.map((m) => m.id)).toEqual([
      first.id,
      second.id,
      third.id,
    ]);
    expect(listMessagesAfter(db, anna, id, second.id, NOW).messages.map((m) => m.id)).toEqual([
      third.id,
    ]);
    expect(listMessagesAfter(db, anna, id, third.id, NOW).messages).toEqual([]);
    expect(listMessagesAfter(db, anna, id, -10, NOW).messages).toHaveLength(3);

    for (let index = 4; index <= 105; index += 1) {
      sendMessage(db, anna, id, `Сообщение ${index}`, NOW);
    }
    const recent = listRecentMessages(db, anna, id, NOW);
    expect(recent).toHaveLength(100);
    expect(recent[0]?.body).toBe("Сообщение 6");
    expect(recent[99]?.body).toBe("Сообщение 105");
    expect(listMessagesAfter(db, anna, id, recent[99]!.id, NOW).messages).toEqual([]);
    const afterHundred = listMessagesAfter(db, anna, id, 100, NOW).messages;
    expect(afterHundred.map((m) => m.body)).toEqual([
      "Сообщение 101",
      "Сообщение 102",
      "Сообщение 103",
      "Сообщение 104",
      "Сообщение 105",
    ]);
  });

  it("после начала встречи блокировка скрывает сообщения контрагента и запрещает обоим писать", async () => {
    const db = makeDb();
    const anna = await makeUser(db, { name: "Аня" });
    const boris = await makeUser(db, { name: "Борис" });
    const carol = await makeUser(db, { name: "Каролина" });
    const id = createActivity(db, anna, meetingRaw({ maxParticipants: "4" }), NOW);
    joinActivity(db, boris, id, NOW);
    joinActivity(db, carol, id, NOW);
    sendMessage(db, boris, id, "от Бориса", NOW);
    sendMessage(db, carol, id, "от Каролины", NOW);
    sendMessage(db, anna, id, "от Ани", NOW);

    blockUser(db, boris, carol, AFTER_START);

    const forBoris = listRecentMessages(db, boris, id, AFTER_START).map((m) => m.body);
    expect(forBoris).toEqual(["от Бориса", "от Ани"]);
    const forCarol = listRecentMessages(db, carol, id, AFTER_START).map((m) => m.body);
    expect(forCarol).toEqual(["от Каролины", "от Ани"]);
    const forAnna = listRecentMessages(db, anna, id, AFTER_START).map((m) => m.body);
    expect(forAnna).toEqual(["от Бориса", "от Каролины", "от Ани"]);

    expectAppError(
      () => sendMessage(db, boris, id, "Борис пишет", AFTER_START),
      "FORBIDDEN",
      "блокировка",
    );
    expectAppError(
      () => sendMessage(db, carol, id, "Каролина пишет", AFTER_START),
      "FORBIDDEN",
      "блокировка",
    );
    expect(sendMessage(db, anna, id, "Аня пишет", AFTER_START).body).toBe("Аня пишет");

    const pollForBoris = listMessagesAfter(db, boris, id, 0, AFTER_START);
    expect(pollForBoris.canPost).toBe(false);
    expect(pollForBoris.readOnlyReason).toBe("blocked");
    expect(pollForBoris.messages.map((m) => m.body)).toEqual(["от Бориса", "от Ани", "Аня пишет"]);
    const pollForAnna = listMessagesAfter(db, anna, id, 0, AFTER_START);
    expect(pollForAnna.canPost).toBe(true);
    expect(pollForAnna.readOnlyReason).toBeNull();

    unblockUser(db, boris, carol);
    expect(listRecentMessages(db, boris, id, AFTER_START).map((m) => m.body)).toContain(
      "от Каролины",
    );
    expect(listMessagesAfter(db, boris, id, 0, AFTER_START).canPost).toBe(true);
    expect(sendMessage(db, carol, id, "Снова можно писать", AFTER_START).body).toBe(
      "Снова можно писать",
    );
  });
});
