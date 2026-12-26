import { describe, expect, it } from "vitest";
import {
  cancelActivity,
  createActivity,
  getActivityDetails,
  joinActivity,
  leaveActivity,
  listCatalog,
  listMyActivities,
  transferOrganizerAndLeave,
} from "@/lib/activities/service";
import { adminHideActivity, adminSetUserBanned } from "@/lib/admin/service";
import { EMPTY_ACTIVITY_FILTERS } from "@/lib/types";
import {
  AFTER_START,
  eventRaw,
  expectAppError,
  makeDb,
  makeUser,
  meetingRaw,
  NOW,
} from "./helpers";

describe("создание активностей", () => {
  it("создаёт встречу, добавляет организатора участником и считает лимит", async () => {
    const db = makeDb();
    const organizer = await makeUser(db, { name: "Аня Орлова" });
    const id = createActivity(db, organizer, meetingRaw(), NOW);
    const details = getActivityDetails(db, id, organizer, NOW);
    expect(details).not.toBeNull();
    expect(details!.kind).toBe("meetup");
    expect(details!.title).toBe("Настольные игры в субботу");
    expect(details!.startsAt).toBe("2026-12-27T16:00:00.000Z");
    expect(details!.maxParticipants).toBe(4);
    expect(details!.participantsCount).toBe(1);
    expect(details!.participants[0]).toMatchObject({
      id: organizer,
      displayName: "Аня Орлова",
      isOrganizer: true,
    });
    expect(details!.viewer).toMatchObject({
      isParticipant: true,
      isOrganizer: true,
      canCancel: true,
      canTransfer: false,
      canLeave: false,
      canPost: true,
    });
    expect(
      db.prepare("SELECT COUNT(*) AS count FROM participants WHERE activity_id = ?").get(id),
    ).toEqual({ count: 1 });
  });

  it("создаёт событие без лимита мест и с обязательной ссылкой", async () => {
    const db = makeDb();
    const organizer = await makeUser(db);
    const id = createActivity(db, organizer, eventRaw(), NOW);
    const details = getActivityDetails(db, id, null, NOW);
    expect(details?.kind).toBe("event");
    expect(details?.maxParticipants).toBeNull();
    expect(details?.sourceUrl).toBe("https://example.com/events/art");
    expect(details?.maxParticipants).toBeNull();
  });

  it("валидирует поля, время и лимит участников", async () => {
    const db = makeDb();
    const organizer = await makeUser(db);

    const badBaseFields = expectAppError(
      () =>
        createActivity(
          db,
          organizer,
          meetingRaw({
            title: "Игр",
            description: "Мало",
            category: "unknown" as never,
            city: "М",
            place: "Да",
          }),
          NOW,
        ),
      "VALIDATION",
    );
    expect(badBaseFields.fieldErrors).toMatchObject({
      title: expect.any(String),
      description: expect.any(String),
      category: expect.any(String),
      city: expect.any(String),
      place: expect.any(String),
    });

    const badCustomFields = expectAppError(
      () =>
        createActivity(
          db,
          organizer,
          meetingRaw({ date: "2026-02-31", maxParticipants: "1" }),
          NOW,
        ),
      "VALIDATION",
    );
    expect(badCustomFields.fieldErrors).toMatchObject({
      date: expect.any(String),
      maxParticipants: expect.any(String),
    });

    const badTime = expectAppError(
      () =>
        createActivity(
          db,
          organizer,
          meetingRaw({ date: "2026-12-27", time: "25:00" }),
          NOW,
        ),
      "VALIDATION",
    );
    expect(badTime.fieldErrors?.time).toBeTruthy();

    const tooSoon = expectAppError(
      () =>
        createActivity(
          db,
          organizer,
          meetingRaw({ date: "2026-12-25", time: "15:14", maxParticipants: "4" }),
          NOW,
        ),
      "VALIDATION",
    );
    expect(tooSoon.fieldErrors?.time).toBeTruthy();

    const exactlyFifteenMinutes = createActivity(
      db,
      organizer,
      meetingRaw({ date: "2026-12-25", time: "15:15", maxParticipants: "2" }),
      NOW,
    );
    expect(exactlyFifteenMinutes).toBeTruthy();

    const maxTooHigh = expectAppError(
      () => createActivity(db, organizer, meetingRaw({ maxParticipants: "51" }), NOW),
      "VALIDATION",
    );
    expect(maxTooHigh.fieldErrors?.maxParticipants).toBeTruthy();

    const nonNumeric = expectAppError(
      () => createActivity(db, organizer, meetingRaw({ maxParticipants: "шесть" }), NOW),
      "VALIDATION",
    );
    expect(nonNumeric.fieldErrors?.maxParticipants).toBeTruthy();

    const eventWithoutUrl = expectAppError(
      () => createActivity(db, organizer, eventRaw({ sourceUrl: "" }), NOW),
      "VALIDATION",
    );
    expect(eventWithoutUrl.fieldErrors?.sourceUrl).toBeTruthy();

    const eventWithBadProtocol = expectAppError(
      () => createActivity(db, organizer, eventRaw({ sourceUrl: "javascript:alert(1)" }), NOW),
      "VALIDATION",
    );
    expect(eventWithBadProtocol.fieldErrors?.sourceUrl).toBeTruthy();

    const anonymous = expectAppError(() => createActivity(db, null, meetingRaw(), NOW), "UNAUTHENTICATED");
    expect(anonymous.code).toBe("UNAUTHENTICATED");
  });

  it("нормализует город и место", async () => {
    const db = makeDb();
    const organizer = await makeUser(db);
    const id = createActivity(
      db,
      organizer,
      meetingRaw({ city: "  санкт-петербург ", place: "  Кафе   «Пышечная»  " }),
      NOW,
    );
    const details = getActivityDetails(db, id, organizer, NOW);
    expect(details?.city).toBe("Санкт-Петербург");
    expect(details?.place).toBe("Кафе «Пышечная»");
  });
});

describe("афиша и фильтры", () => {
  it("сортирует по времени, фильтрует по типу, категории, городу и дате", async () => {
    const db = makeDb();
    const anna = await makeUser(db, { name: "Аня" });
    const boris = await makeUser(db, { name: "Борис" });

    const boardGames = createActivity(db, anna, meetingRaw(), NOW);
    const walk = createActivity(
      db,
      anna,
      meetingRaw({
        title: "Прогулка по ВДНХ",
        description: "Идём гулять и фотографировать павильоны.",
        category: "walks",
        date: "2026-12-26",
        time: "12:00",
        city: "Москва",
        place: "ВДНХ, главный вход",
      }),
      NOW,
    );
    const lecture = createActivity(
      db,
      boris,
      eventRaw({
        title: "Лекция о современном искусстве",
        description: "Лекция для всех, кто хочет понимать искусство.",
        category: "learning",
        date: "2026-12-27",
        time: "20:00",
        city: "Казань",
        place: "Центр современной культуры",
        sourceUrl: "https://example.com/lecture",
      }),
      NOW,
    );

    const all = listCatalog(db, EMPTY_ACTIVITY_FILTERS, null, NOW);
    expect(all.totalUpcoming).toBe(3);
    expect(all.cities).toEqual(["Москва", "Казань"]);
    expect(all.featured?.id).toBe(walk);
    expect(all.activities.map((item) => item.id)).toEqual([walk, boardGames, lecture]);

    expect(
      listCatalog(db, { ...EMPTY_ACTIVITY_FILTERS, type: "event" }, null, NOW).activities.map(
        (item) => item.id,
      ),
    ).toEqual([lecture]);
    expect(
      listCatalog(db, { ...EMPTY_ACTIVITY_FILTERS, category: "board_games" }, null, NOW).activities.map(
        (item) => item.id,
      ),
    ).toEqual([boardGames]);
    expect(
      listCatalog(db, { ...EMPTY_ACTIVITY_FILTERS, city: "Казань" }, null, NOW).activities.map(
        (item) => item.id,
      ),
    ).toEqual([lecture]);
    expect(
      listCatalog(db, { ...EMPTY_ACTIVITY_FILTERS, date: "2026-12-27" }, null, NOW).activities.map(
        (item) => item.id,
      ),
    ).toEqual([boardGames, lecture]);
    expect(
      listCatalog(
        db,
        {
          ...EMPTY_ACTIVITY_FILTERS,
          type: "meetup",
          category: "board_games",
          city: "Москва",
          date: "2026-12-27",
        },
        null,
        NOW,
      ).activities.map((item) => item.id),
    ).toEqual([boardGames]);
    expect(
      listCatalog(db, { ...EMPTY_ACTIVITY_FILTERS, date: "2027-01-01" }, null, NOW).activities,
    ).toEqual([]);
  });

  it("исключает прошедшие, отменённые, скрытые и активности забаненных организаторов", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true });
    const anna = await makeUser(db);
    const boris = await makeUser(db);

    const active = createActivity(db, anna, meetingRaw(), NOW);
    const cancelled = createActivity(db, anna, meetingRaw({ title: "Отменённая встреча" }), NOW);
    cancelActivity(db, anna, cancelled, NOW);
    const hidden = createActivity(db, anna, meetingRaw({ title: "Скрытая встреча" }), NOW);
    adminHideActivity(db, admin, hidden, NOW);
    const bannedOrganizer = createActivity(db, boris, meetingRaw({ title: "Встреча Бориса" }), NOW);
    adminSetUserBanned(db, admin, boris, true, NOW);

    expect(listCatalog(db, EMPTY_ACTIVITY_FILTERS, null, NOW).activities.map((a) => a.id)).toEqual([
      active,
    ]);
    expect(listCatalog(db, EMPTY_ACTIVITY_FILTERS, null, AFTER_START).activities).toEqual([]);
    expect(getActivityDetails(db, cancelled, null, NOW)).toBeNull();
    expect(getActivityDetails(db, hidden, anna, NOW)).toBeNull();
    expect(getActivityDetails(db, bannedOrganizer, boris, NOW)).toBeNull();
    expect(listCatalog(db, EMPTY_ACTIVITY_FILTERS, null, AFTER_START).totalUpcoming).toBe(0);
  });
});

describe("присоединение и лимит мест", () => {
  it("не превышает лимит, не дублирует участие и освобождает место после выхода", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const carol = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw({ maxParticipants: "2" }), NOW);

    joinActivity(db, boris, id, NOW);
    expect(getActivityDetails(db, id, boris, NOW)?.participantsCount).toBe(2);
    expect(getActivityDetails(db, id, boris, NOW)?.viewer.canLeave).toBe(true);
    expect(
      getActivityDetails(db, id, boris, NOW)?.viewer.joinDisabledReason,
    ).toBeNull();

    expectAppError(() => joinActivity(db, boris, id, NOW), "CONFLICT", "уже участвуете");
    expectAppError(() => joinActivity(db, carol, id, NOW), "CONFLICT", "Свободных мест не осталось");

    const carolView = getActivityDetails(db, id, carol, NOW);
    expect(carolView?.viewer.canJoin).toBe(false);
    expect(carolView?.viewer.joinDisabledReason).toBe("Свободных мест не осталось.");

    leaveActivity(db, boris, id, NOW);
    expect(getActivityDetails(db, id, carol, NOW)?.viewer.canJoin).toBe(true);
    joinActivity(db, carol, id, NOW);
    expect(getActivityDetails(db, id, carol, NOW)?.participantsCount).toBe(2);
  });

  it("событие без лимита принимает много участников", async () => {
    const db = makeDb();
    const author = await makeUser(db);
    const id = createActivity(db, author, eventRaw(), NOW);
    for (let index = 0; index < 4; index += 1) {
      const user = await makeUser(db);
      joinActivity(db, user, id, NOW);
    }
    const details = getActivityDetails(db, id, null, NOW);
    expect(details?.participantsCount).toBe(5);
    expect(details?.maxParticipants).toBeNull();
  });

  it("запрещает присоединение после начала и к отменённой активности", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const first = createActivity(db, anna, meetingRaw(), NOW);
    expectAppError(() => joinActivity(db, boris, first, AFTER_START), "CONFLICT", "уже началась");

    const second = createActivity(db, anna, meetingRaw(), NOW);
    cancelActivity(db, anna, second, NOW);
    expectAppError(
      () => joinActivity(db, boris, second, NOW),
      "CONFLICT",
      "Активность отменена",
    );

    const event = createActivity(db, anna, eventRaw(), NOW);
    const afterEventStart = new Date("2026-12-28T16:00:01.000Z");
    expectAppError(
      () => joinActivity(db, boris, event, afterEventStart),
      "CONFLICT",
      "уже началось",
    );
  });
});

describe("выход, передача роли и отмена", () => {
  it("участник может выйти только до начала; организатор — не может", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const carol = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, id, NOW);

    expectAppError(() => leaveActivity(db, anna, id, NOW), "FORBIDDEN", "организатор");
    expectAppError(() => leaveActivity(db, carol, id, NOW), "CONFLICT", "не участвуете");
    expectAppError(() => leaveActivity(db, boris, id, AFTER_START), "CONFLICT", "уже началась");

    leaveActivity(db, boris, id, NOW);
    expect(getActivityDetails(db, id, boris, NOW)?.viewer.isParticipant).toBe(false);
    expectAppError(() => leaveActivity(db, boris, id, NOW), "CONFLICT", "не участвуете");
  });

  it("организатор передаёт роль и выходит одной операцией", async () => {
    const db = makeDb();
    const anna = await makeUser(db, { name: "Аня" });
    const boris = await makeUser(db, { name: "Борис" });
    const carol = await makeUser(db, { name: "Каролина" });
    const id = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, id, NOW);

    expectAppError(
      () => transferOrganizerAndLeave(db, boris, id, anna, NOW),
      "FORBIDDEN",
      "Только организатор",
    );
    expect(
      expectAppError(() => transferOrganizerAndLeave(db, anna, id, carol, NOW), "VALIDATION")
        .fieldErrors?.newOrganizerId,
    ).toBeTruthy();
    expect(
      expectAppError(() => transferOrganizerAndLeave(db, anna, id, anna, NOW), "VALIDATION")
        .fieldErrors?.newOrganizerId,
    ).toBeTruthy();

    const before = getActivityDetails(db, id, anna, NOW);
    expect(before?.viewer.canTransfer).toBe(true);

    transferOrganizerAndLeave(db, anna, id, boris, NOW);
    expect(getActivityDetails(db, id, anna, NOW)?.viewer.isParticipant).toBe(false);
    expect(getActivityDetails(db, id, anna, NOW)?.viewer.isOrganizer).toBe(false);

    const asBoris = getActivityDetails(db, id, boris, NOW);
    expect(asBoris?.organizer.id).toBe(boris);
    expect(asBoris?.participants.map((p) => p.id)).toEqual([boris]);
    expect(asBoris?.viewer).toMatchObject({
      isOrganizer: true,
      isParticipant: true,
      canCancel: true,
      canTransfer: false,
    });

    const annaList = listMyActivities(db, anna, NOW);
    expect(annaList.upcoming).toEqual([]);
    const borisList = listMyActivities(db, boris, NOW);
    expect(borisList.upcoming.map((item) => item.id)).toEqual([id]);
    expect(borisList.upcoming[0]?.isOrganizer).toBe(true);
  });

  it("нельзя передать роль после начала, при одном участнике или забаненному участнику", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true });
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const carol = await makeUser(db);

    const solo = createActivity(db, anna, meetingRaw(), NOW);
    expectAppError(
      () => transferOrganizerAndLeave(db, anna, solo, boris, NOW),
      "VALIDATION",
      "не участвует",
    );

    const id = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, id, NOW);
    joinActivity(db, carol, id, NOW);
    adminSetUserBanned(db, admin, boris, true, NOW);
    expectAppError(
      () => transferOrganizerAndLeave(db, anna, id, boris, NOW),
      "VALIDATION",
      "заблокирован",
    );
    expectAppError(
      () => transferOrganizerAndLeave(db, anna, id, carol, AFTER_START),
      "CONFLICT",
      "уже началась",
    );
    expect(getActivityDetails(db, id, anna, AFTER_START)?.viewer.canTransfer).toBe(false);
  });

  it("отменяет только организатор и только до начала; чат становится read-only", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const carol = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, id, NOW);

    expectAppError(() => cancelActivity(db, boris, id, NOW), "FORBIDDEN", "Только организатор");
    expectAppError(() => cancelActivity(db, carol, id, NOW), "FORBIDDEN", "Только организатор");
    expectAppError(() => cancelActivity(db, anna, id, AFTER_START), "CONFLICT", "уже началась");

    cancelActivity(db, anna, id, NOW);
    expect(getActivityDetails(db, id, anna, NOW)).toMatchObject({
      status: "cancelled",
      isCancelled: true,
    });
    const asBoris = getActivityDetails(db, id, boris, NOW);
    expect(asBoris?.status).toBe("cancelled");
    expect(asBoris?.viewer).toMatchObject({
      canPost: false,
      canLeave: false,
      canCancel: false,
      canTransfer: false,
    });
    expect(getActivityDetails(db, id, carol, NOW)).toBeNull();
    expect(getActivityDetails(db, id, null, NOW)).toBeNull();
    expect(listCatalog(db, EMPTY_ACTIVITY_FILTERS, null, NOW).activities).toEqual([]);
    expectAppError(() => cancelActivity(db, anna, id, NOW), "CONFLICT", "уже отменена");
    expectAppError(() => leaveActivity(db, boris, id, NOW), "CONFLICT", "отменена");
    expectAppError(
      () => transferOrganizerAndLeave(db, anna, id, boris, NOW),
      "CONFLICT",
      "отменена",
    );

    const archive = listMyActivities(db, boris, NOW);
    expect(archive.upcoming).toEqual([]);
    expect(archive.archive.map((item) => item.id)).toEqual([id]);
    expect(archive.archive[0]?.status).toBe("cancelled");
  });

  it("после начала встречи действия участия и управления недоступны", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, id, NOW);

    const details = getActivityDetails(db, id, boris, AFTER_START);
    expect(details?.status).toBe("finished");
    expect(details?.viewer).toMatchObject({
      canLeave: false,
      canPost: true,
    });
    const organizerView = getActivityDetails(db, id, anna, AFTER_START);
    expect(organizerView?.viewer).toMatchObject({
      canCancel: false,
      canTransfer: false,
      canPost: true,
    });
    expect(organizerView?.viewer.canJoin).toBe(false);
  });
});

describe("скрытие и бан", () => {
  it("скрытая активность доступна только админу", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true });
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, id, NOW);

    adminHideActivity(db, admin, id, NOW);
    expect(getActivityDetails(db, id, anna, NOW)).toBeNull();
    expect(getActivityDetails(db, id, boris, NOW)).toBeNull();
    const asAdmin = getActivityDetails(db, id, admin, NOW);
    expect(asAdmin?.isHidden).toBe(true);
    expect(asAdmin?.viewer.canJoin).toBe(false);
    expect(asAdmin?.viewer.joinDisabledReason).toBe("Активность скрыта модератором.");
  });
});
