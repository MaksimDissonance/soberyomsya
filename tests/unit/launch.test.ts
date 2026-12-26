import { describe, expect, it } from "vitest";
import {
  createActivity,
  getActivityDetails,
  getOrganizerStats,
  joinActivity,
  leaveActivity,
  listCatalog,
  markAttendance,
  transferOrganizerAndLeave,
  cancelActivity,
} from "@/lib/activities/service";
import { getActivityAvailability } from "@/lib/activities/availability";
import { buildCatalogHref, parseCatalogFilters } from "@/lib/activities/filters";
import { adminSetOrganizerVerified, adminSetUserBanned } from "@/lib/admin/service";
import { createSession, getSessionUser, requestPasswordReset, signIn } from "@/lib/auth/service";
import { deleteAccount, getPublicProfile } from "@/lib/users/service";
import {
  countUnreadNotifications,
  listNotifications,
  markAllNotificationsRead,
} from "@/lib/notifications/service";
import { runActivityJobs } from "@/lib/jobs/activity-jobs";
import { EMPTY_ACTIVITY_FILTERS } from "@/lib/types";
import { resetRateLimits } from "@/lib/rate-limit";
import {
  AFTER_START,
  eventRaw,
  expectAppError,
  expectAppErrorAsync,
  makeDb,
  makeUser,
  meetingRaw,
  NOW,
} from "./helpers";

describe("статус встречи и минимальный порог", () => {
  it("различает набор, подтверждение, аншлаг, завершение и отмену", () => {
    const base = {
      kind: "meetup" as const,
      status: "active" as const,
      startsAt: "2026-12-27T16:00:00.000Z",
      maxParticipants: 4,
      minParticipants: 3,
    };
    expect(
      getActivityAvailability({ ...base, participantsCount: 1, minParticipants: 2 }, NOW),
    ).toBe("recruiting");
    expect(
      getActivityAvailability({ ...base, participantsCount: 2 }, NOW),
    ).toBe("recruiting");
    expect(
      getActivityAvailability({ ...base, participantsCount: 3 }, NOW),
    ).toBe("confirmed");
    expect(
      getActivityAvailability({ ...base, participantsCount: 4 }, NOW),
    ).toBe("full");
    expect(
      getActivityAvailability({ ...base, participantsCount: 4 }, AFTER_START),
    ).toBe("finished");
    expect(
      getActivityAvailability({ ...base, participantsCount: 1, status: "cancelled" }, NOW),
    ).toBe("cancelled");
    expect(
      getActivityAvailability(
        {
          kind: "event",
          status: "active",
          startsAt: "2026-12-27T16:00:00.000Z",
          participantsCount: 1,
          maxParticipants: null,
          minParticipants: null,
        },
        NOW,
      ),
    ).toBe("confirmed");
  });

  it("сохраняет район и минимум, проверяет min <= max и значение по умолчанию", async () => {
    const db = makeDb();
    const organizer = await makeUser(db);
    const id = createActivity(
      db,
      organizer,
      meetingRaw({ district: "  Басманный  ", minParticipants: "3", maxParticipants: "5" }),
      NOW,
    );
    const details = getActivityDetails(db, id, organizer, NOW);
    expect(details?.district).toBe("Басманный");
    expect(details?.minParticipants).toBe(3);
    expect(details?.availability).toBe("recruiting");

    const defaultMin = createActivity(db, organizer, meetingRaw({ maxParticipants: "6" }), NOW);
    expect(getActivityDetails(db, defaultMin, organizer, NOW)?.minParticipants).toBe(2);

    const tooBig = expectAppError(
      () =>
        createActivity(
          db,
          organizer,
          meetingRaw({ maxParticipants: "4", minParticipants: "5" }),
          NOW,
        ),
      "VALIDATION",
    );
    expect(tooBig.fieldErrors?.minParticipants).toBeTruthy();

    const zero = expectAppError(
      () => createActivity(db, organizer, meetingRaw({ minParticipants: "1" }), NOW),
      "VALIDATION",
    );
    expect(zero.fieldErrors?.minParticipants).toBeTruthy();

    const longDistrict = expectAppError(
      () => createActivity(db, organizer, meetingRaw({ district: "р".repeat(81) }), NOW),
      "VALIDATION",
    );
    expect(longDistrict.fieldErrors?.district).toBeTruthy();
  });
});

describe("быстрые фильтры: сегодня, выходные и район", () => {
  it("фильтрует по when, району и разбирает параметры ссылки", async () => {
    const db = makeDb();
    const anna = await makeUser(db, { name: "Аня" });

    const today = createActivity(
      db,
      anna,
      meetingRaw({
        title: "Сегодняшняя встреча",
        date: "2026-12-25",
        time: "19:00",
        district: "Тверской",
        minParticipants: "2",
      }),
      NOW,
    );
    const saturday = createActivity(
      db,
      anna,
      meetingRaw({
        title: "Субботняя прогулка",
        category: "walks",
        date: "2026-12-26",
        time: "12:00",
        district: "ВДНХ",
      }),
      NOW,
    );
    const sunday = createActivity(
      db,
      anna,
      meetingRaw({
        title: "Воскресные настолки",
        date: "2026-12-27",
        time: "19:00",
        district: "Басманный",
      }),
      NOW,
    );
    const nextWeek = createActivity(
      db,
      anna,
      eventRaw({
        title: "Событие на следующей неделе",
        date: "2026-12-30",
        time: "18:00",
        district: "Басманный",
      }),
      NOW,
    );

    const all = listCatalog(db, EMPTY_ACTIVITY_FILTERS, null, NOW);
    expect(all.districts).toEqual(["Басманный", "ВДНХ", "Тверской"]);

    expect(
      listCatalog(db, { ...EMPTY_ACTIVITY_FILTERS, when: "today" }, null, NOW).activities.map(
        (item) => item.id,
      ),
    ).toEqual([today]);
    expect(
      listCatalog(db, { ...EMPTY_ACTIVITY_FILTERS, when: "weekend" }, null, NOW).activities.map(
        (item) => item.id,
      ),
    ).toEqual([saturday, sunday]);
    expect(
      listCatalog(
        db,
        { ...EMPTY_ACTIVITY_FILTERS, district: "Басманный" },
        null,
        NOW,
      ).activities.map((item) => item.id),
    ).toEqual([sunday, nextWeek]);

    const parsed = parseCatalogFilters({ when: "weekend", district: "ВДНХ", date: "bad-date" });
    expect(parsed.when).toBe("weekend");
    expect(parsed.district).toBe("ВДНХ");
    expect(parsed.date).toBeNull();

    const dateOverridesWhen = parseCatalogFilters({ when: "weekend", date: "2026-12-30" });
    expect(dateOverridesWhen.date).toBe("2026-12-30");
    expect(dateOverridesWhen.when).toBeNull();

    const href = buildCatalogHref(EMPTY_ACTIVITY_FILTERS, {
      district: "Басманный",
      when: "today",
    });
    expect(href).toContain("district=");
    expect(href).toContain("when=today");
    expect(href.endsWith("#meetings")).toBe(true);
  });
});

describe("фоновые задачи: автоотмена и напоминания", () => {
  it("отменяет недобравшуюся встречу за 4 часа и не трогает только что созданную", async () => {
    const db = makeDb();
    const organizer = await makeUser(db, { name: "Организатор" });
    const participant = await makeUser(db, { name: "Участник" });

    const notEnough = createActivity(
      db,
      organizer,
      meetingRaw({ title: "Недобравшаяся встреча", maxParticipants: "5", minParticipants: "3" }),
      NOW,
    );
    joinActivity(db, participant, notEnough, NOW);

    const enough = createActivity(
      db,
      organizer,
      meetingRaw({
        title: "Собравшаяся встреча",
        maxParticipants: "5",
        minParticipants: "2",
      }),
      NOW,
    );
    joinActivity(db, participant, enough, NOW);

    const beforeWindow = new Date("2026-12-27T11:59:00.000Z"); // 14:59 по Москве
    const early = await runActivityJobs(db, beforeWindow);
    expect(early.autoCancelled).toBe(0);
    expect(getActivityDetails(db, notEnough, organizer, beforeWindow)?.isCancelled).toBe(false);

    const inWindow = new Date("2026-12-27T12:00:00.000Z"); // 15:00 по Москве
    const result = await runActivityJobs(db, inWindow);
    expect(result.autoCancelled).toBe(1);

    const cancelled = getActivityDetails(db, notEnough, organizer, inWindow);
    expect(cancelled?.isCancelled).toBe(true);
    expect(cancelled?.cancelReason).toBe("minimum_not_reached");
    expect(getActivityDetails(db, enough, organizer, inWindow)?.isCancelled).toBe(false);
    expect(getActivityDetails(db, notEnough, null, inWindow)).toBeNull();

    for (const userId of [organizer, participant]) {
      const types = listNotifications(db, userId).map((item) => item.type);
      expect(types).toContain("activity_auto_cancelled");
    }

    const repeat = await runActivityJobs(db, inWindow);
    expect(repeat.autoCancelled).toBe(0);
    expect(
      listNotifications(db, organizer).filter((item) => item.type === "activity_auto_cancelled"),
    ).toHaveLength(1);

    // Встреча, созданная меньше чем за 4 часа до начала, не отменяется автоматически.
    const soon = new Date("2026-12-25T13:30:00.000Z"); // 16:30 по Москве
    const lastMinute = createActivity(
      db,
      organizer,
      meetingRaw({
        title: "Создана за три часа",
        date: "2026-12-25",
        time: "19:00",
        minParticipants: "3",
      }),
      soon,
    );
    const late = await runActivityJobs(db, new Date("2026-12-25T14:00:00.000Z"));
    expect(late.autoCancelled).toBe(0);
    expect(getActivityDetails(db, lastMinute, organizer, soon)?.isCancelled).toBe(false);
  });

  it("отправляет напоминания за 24 и 2 часа один раз и даёт прочитать уведомления", async () => {
    const db = makeDb();
    const organizer = await makeUser(db, { name: "Организатор" });
    const participant = await makeUser(db, { name: "Участник" });
    const activityId = createActivity(db, organizer, meetingRaw({ minParticipants: "2" }), NOW);
    joinActivity(db, participant, activityId, NOW);

    // 26 декабря, 19:30 по Москве — до встречи меньше 24 часов, но больше 2.
    const first = await runActivityJobs(db, new Date("2026-12-26T16:30:00.000Z"));
    expect(first.reminders24).toBe(2);
    expect(first.reminders2).toBe(0);
    expect(first.emailsSent).toBe(0);

    // Повторный запуск не дублирует 24-часовое напоминание.
    const repeat = await runActivityJobs(db, new Date("2026-12-26T17:00:00.000Z"));
    expect(repeat.reminders24).toBe(0);

    // 27 декабря, 17:15 по Москве — до встречи меньше 2 часов.
    const second = await runActivityJobs(db, new Date("2026-12-27T14:15:00.000Z"));
    expect(second.reminders2).toBe(2);
    expect(second.reminders24).toBe(0);

    expect(countUnreadNotifications(db, participant)).toBe(2);
    const notifications = listNotifications(db, participant);
    expect(notifications.map((item) => item.type)).toEqual(["reminder_2h", "reminder_24h"]);
    expect(notifications[0]?.link).toBe(`/activities/${activityId}`);

    expect(markAllNotificationsRead(db, participant, new Date("2026-12-27T14:20:00.000Z"))).toBe(2);
    expect(countUnreadNotifications(db, participant)).toBe(0);
    expect(markAllNotificationsRead(db, participant)).toBe(0);
  });
});

describe("отметка явки и репутация организатора", () => {
  it("отмечает пришедших после начала, считает явку и защищает от чужих правок", async () => {
    const db = makeDb();
    const organizer = await makeUser(db, { name: "Организатор" });
    const first = await makeUser(db, { name: "Первый" });
    const second = await makeUser(db, { name: "Второй" });
    const activityId = createActivity(db, organizer, meetingRaw({ minParticipants: "2" }), NOW);
    joinActivity(db, first, activityId, NOW);
    joinActivity(db, second, activityId, NOW);

    const beforeStart = getActivityDetails(db, activityId, organizer, NOW);
    expect(beforeStart?.viewer.canMarkAttendance).toBe(false);
    expectAppError(
      () => markAttendance(db, organizer, activityId, [first], NOW),
      "CONFLICT",
    );
    expectAppError(
      () => markAttendance(db, first, activityId, [second], AFTER_START),
      "FORBIDDEN",
    );

    const details = getActivityDetails(db, activityId, organizer, AFTER_START);
    expect(details?.viewer.canMarkAttendance).toBe(true);
    expect(details?.participants.find((p) => p.id === first)?.attended).toBeNull();
    // Другие участники не видят отметок явки.
    const otherView = getActivityDetails(db, activityId, first, AFTER_START);
    expect(otherView?.participants.find((p) => p.id === second)?.attended).toBeNull();

    const partial = markAttendance(db, organizer, activityId, [first], AFTER_START);
    expect(partial).toEqual({ total: 2, attended: 1 });
    const afterMark = getActivityDetails(db, activityId, organizer, AFTER_START);
    expect(afterMark?.participants.find((p) => p.id === first)?.attended).toBe(true);
    expect(afterMark?.participants.find((p) => p.id === second)?.attended).toBe(false);

    let stats = getOrganizerStats(db, organizer, AFTER_START);
    expect(stats).toMatchObject({
      hostedCount: 1,
      markedCount: 2,
      attendedCount: 1,
      showRate: 50,
      verified: false,
    });

    markAttendance(db, organizer, activityId, [first, second], AFTER_START);
    stats = getOrganizerStats(db, organizer, AFTER_START);
    expect(stats.attendedCount).toBe(2);
    expect(stats.showRate).toBe(100);

    // Профиль организатора показывает статистику.
    const profile = getPublicProfile(db, organizer, null, AFTER_START);
    expect(profile?.organizerStats.showRate).toBe(100);
    expect(profile?.organizerStats.hostedCount).toBe(1);
  });

  it("ставит и снимает бейдж проверенного организатора только администратор", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true, name: "Админ" });
    const organizer = await makeUser(db, { name: "Организатор" });
    const banned = await makeUser(db, { name: "Забанен" });

    expectAppError(
      () => adminSetOrganizerVerified(db, organizer, organizer, true, NOW),
      "FORBIDDEN",
    );
    adminSetOrganizerVerified(db, admin, organizer, true, NOW);
    expect(getOrganizerStats(db, organizer, NOW).verified).toBe(true);
    expect(getPublicProfile(db, organizer, null, NOW)?.organizerStats.verified).toBe(true);

    adminSetUserBanned(db, admin, banned, true, NOW);
    expectAppError(
      () => adminSetOrganizerVerified(db, admin, banned, true, NOW),
      "CONFLICT",
    );

    adminSetOrganizerVerified(db, admin, organizer, false, NOW);
    expect(getOrganizerStats(db, organizer, NOW).verified).toBe(false);
  });
});

describe("уведомления и удаление аккаунта", () => {
  it("создаёт уведомления при участии, выходе, отмене и передаче роли", async () => {
    const db = makeDb();
    const organizer = await makeUser(db, { name: "Организатор" });
    const participant = await makeUser(db, { name: "Участник" });
    const activityId = createActivity(db, organizer, meetingRaw({ minParticipants: "2" }), NOW);

    joinActivity(db, participant, activityId, NOW);
    expect(listNotifications(db, organizer)[0]).toMatchObject({
      type: "participant_joined",
      link: `/activities/${activityId}`,
    });

    leaveActivity(db, participant, activityId, NOW);
    expect(listNotifications(db, organizer)[0]?.type).toBe("participant_left");

    joinActivity(db, participant, activityId, NOW);
    transferOrganizerAndLeave(db, organizer, activityId, participant, NOW);
    expect(listNotifications(db, participant)[0]?.type).toBe("organizer_transferred");
    expect(getActivityDetails(db, activityId, participant, NOW)?.viewer.isOrganizer).toBe(true);

    cancelActivity(db, participant, activityId, NOW);
    // Участников, кроме организатора, нет — уведомление не создаётся, но статус меняется.
    expect(getActivityDetails(db, activityId, participant, NOW)?.isCancelled).toBe(true);
  });

  it("удаляет аккаунт после подтверждения паролем и каскадно чистит данные", async () => {
    const db = makeDb();
    const anna = await makeUser(db, { name: "Анна", password: "secret123" });
    const boris = await makeUser(db, { name: "Борис" });
    const session = createSession(db, anna, NOW);
    const activityId = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, activityId, NOW);

    await expectAppErrorAsync(() => deleteAccount(db, anna, ""), "VALIDATION");
    await expectAppErrorAsync(() => deleteAccount(db, anna, "wrong-password"), "VALIDATION");
    await expectAppErrorAsync(() => deleteAccount(db, null, "secret123"), "UNAUTHENTICATED");

    await deleteAccount(db, anna, "secret123");
    expect(getSessionUser(db, session.token, NOW)).toBeNull();
    expect(getActivityDetails(db, activityId, boris, NOW)).toBeNull();
    expect(getPublicProfile(db, anna, null, NOW)).toBeNull();
    expect(
      db.prepare("SELECT COUNT(*) AS count FROM participants WHERE user_id = ?").get(anna),
    ).toEqual({ count: 0 });
  });

  it("не даёт удалить единственного администратора", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true, name: "Админ", password: "adminpass123" });
    const otherAdmin = await makeUser(db, {
      admin: true,
      name: "Второй админ",
      password: "adminpass123",
    });

    // Пока админов двое, удалить одного можно.
    await deleteAccount(db, otherAdmin, "adminpass123");
    expect(db.prepare("SELECT 1 FROM users WHERE id = ?").get(otherAdmin)).toBeUndefined();

    await expectAppErrorAsync(
      () => deleteAccount(db, admin, "adminpass123"),
      "CONFLICT",
      "единственного администратора",
    );

    const third = await makeUser(db, {
      admin: true,
      name: "Третий админ",
      password: "adminpass123",
    });
    await deleteAccount(db, admin, "adminpass123");
    expect(db.prepare("SELECT 1 FROM users WHERE id = ?").get(third)).toBeTruthy();
  });
});

describe("ограничение частоты запросов", () => {
  it("ограничивает попытки входа и запросы сброса пароля", async () => {
    const db = makeDb();
    const userId = await makeUser(db, { email: "limit@test.local", password: "correct123" });

    for (let attempt = 0; attempt < 10; attempt += 1) {
      await expectAppErrorAsync(
        () => signIn(db, { email: "limit@test.local", password: "wrong" }, NOW),
        "UNAUTHENTICATED",
      );
    }
    await expectAppErrorAsync(
      () => signIn(db, { email: "limit@test.local", password: "correct123" }, NOW),
      "RATE_LIMITED",
    );

    resetRateLimits();
    const login = await signIn(db, { email: "limit@test.local", password: "correct123" }, NOW);
    expect(login.user.id).toBe(userId);

    for (let attempt = 0; attempt < 3; attempt += 1) {
      expect(requestPasswordReset(db, "limit@test.local", NOW).token).toBeTruthy();
    }
    const limited = expectAppError(
      () => requestPasswordReset(db, "limit@test.local", NOW),
      "RATE_LIMITED",
    );
    expect(limited.message).toContain("Слишком много");
  });
});
