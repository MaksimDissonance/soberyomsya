import { afterEach, describe, expect, it } from "vitest";
import {
  createActivity,
  getActivityDetails,
  joinActivity,
  leaveActivity,
  listCatalog,
} from "@/lib/activities/service";
import {
  adminHideActivity,
  adminSetReportStatus,
  adminSetUserBanned,
  listAdminUsers,
  listReportsForAdmin,
} from "@/lib/admin/service";
import { getSessionUser, requestPasswordReset, signIn, signUp } from "@/lib/auth/service";
import { getTheme, setTheme } from "@/lib/settings";
import { reportActivity, reportUser } from "@/lib/reports/service";
import {
  blockUser,
  getBlockedIdsFor,
  isBlockedBetween,
  listBlockedUsers,
  unblockUser,
} from "@/lib/social/blocks";
import { getPublicProfile } from "@/lib/users/service";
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

const originalAdminEmails = process.env.ADMIN_EMAILS;
afterEach(() => {
  if (originalAdminEmails === undefined) delete process.env.ADMIN_EMAILS;
  else process.env.ADMIN_EMAILS = originalAdminEmails;
});

describe("жалобы", () => {
  it("принимает жалобу на чужую активность и блокирует дубли и жалобы на себя", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw(), NOW);

    reportActivity(db, boris, id, { reason: "spam", comment: "  Похоже на рекламу  " }, NOW);
    const rows = db.prepare("SELECT * FROM reports").all() as Array<{
      target_type: string;
      target_activity_id: string;
      reason: string;
      comment: string;
      status: string;
    }>;
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      target_type: "activity",
      target_activity_id: id,
      reason: "spam",
      comment: "Похоже на рекламу",
      status: "new",
    });

    expectAppError(
      () => reportActivity(db, boris, id, { reason: "spam", comment: "" }, NOW),
      "CONFLICT",
      "уже отправляли",
    );
    expectAppError(
      () => reportActivity(db, anna, id, { reason: "other", comment: "" }, NOW),
      "FORBIDDEN",
      "свою встречу",
    );
    expectAppError(
      () => reportActivity(db, boris, "missing", { reason: "spam", comment: "" }, NOW),
      "NOT_FOUND",
    );
    expectAppError(
      () => reportActivity(db, null, id, { reason: "spam", comment: "" }, NOW),
      "UNAUTHENTICATED",
    );

    const badReason = expectAppError(
      () => reportActivity(db, boris, "missing", { reason: "bad" as never, comment: "" }, NOW),
      "VALIDATION",
    );
    expect(badReason.fieldErrors?.reason).toBeTruthy();

    const dave = await makeUser(db);
    const validated = expectAppError(
      () =>
        reportActivity(
          db,
          dave,
          id,
          { reason: "spam", comment: "а".repeat(501) },
          NOW,
        ),
      "VALIDATION",
    );
    expect(validated.fieldErrors?.comment).toBeTruthy();

    const event = createActivity(db, anna, eventRaw(), NOW);
    reportActivity(db, boris, event, { reason: "unsafe", comment: "" }, NOW);
    expect(db.prepare("SELECT COUNT(*) AS c FROM reports").get()).toEqual({ c: 2 });
  });

  it("принимает жалобу на пользователя, но не на себя и не на скрытую цель", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true });
    const anna = await makeUser(db);
    const boris = await makeUser(db, { email: "boris@test.local" });
    const carol = await makeUser(db);

    reportUser(db, boris, anna, { reason: "abuse", comment: "Угрозы в чате" }, NOW);
    expectAppError(
      () => reportUser(db, boris, anna, { reason: "abuse", comment: "" }, NOW),
      "CONFLICT",
      "уже отправляли",
    );
    expectAppError(
      () => reportUser(db, anna, anna, { reason: "abuse", comment: "" }, NOW),
      "FORBIDDEN",
      "на себя",
    );
    expectAppError(
      () => reportUser(db, boris, "missing", { reason: "abuse", comment: "" }, NOW),
      "NOT_FOUND",
    );

    const activity = createActivity(db, anna, meetingRaw(), NOW);
    adminSetUserBanned(db, admin, anna, true, NOW);
    expectAppError(
      () => reportUser(db, carol, anna, { reason: "spam", comment: "" }, NOW),
      "NOT_FOUND",
    );
    expectAppError(
      () => reportActivity(db, boris, activity, { reason: "spam", comment: "" }, NOW),
      "NOT_FOUND",
    );
  });
});

describe("личные блокировки", () => {
  it("нельзя заблокировать того, с кем вы вместе идёте на будущую активность", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, id, NOW);

    expectAppError(() => blockUser(db, anna, boris, NOW), "CONFLICT", "вместе участвуете");
    expectAppError(() => blockUser(db, anna, anna, NOW), "VALIDATION");
    expectAppError(() => blockUser(db, anna, "missing", NOW), "NOT_FOUND");
    expect(isBlockedBetween(db, anna, boris)).toBe(false);

    leaveActivity(db, boris, id, NOW);
    blockUser(db, anna, boris, NOW);
    blockUser(db, anna, boris, NOW);
    expect(isBlockedBetween(db, anna, boris)).toBe(true);
    expect(isBlockedBetween(db, boris, anna)).toBe(true);
    expect(getBlockedIdsFor(db, anna).has(boris)).toBe(true);
    expect(getBlockedIdsFor(db, boris).has(anna)).toBe(true);
    expect(listBlockedUsers(db, anna).map((user) => user.id)).toEqual([boris]);
    expect(listBlockedUsers(db, boris)).toEqual([]);
  });

  it("скрывает контент друг от друга, запрещает общие активности и снимается разблокировкой", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true });
    const anna = await makeUser(db, { name: "Аня" });
    const boris = await makeUser(db, { name: "Борис" });
    const carol = await makeUser(db, { name: "Каролина" });

    const annaActivity = createActivity(db, anna, meetingRaw({ title: "Встреча Ани" }), NOW);
    const borisActivity = createActivity(db, boris, meetingRaw({ title: "Встреча Бориса" }), NOW);
    const carolActivity = createActivity(db, carol, meetingRaw({ title: "Встреча Каролины" }), NOW);

    blockUser(db, anna, boris, NOW);

    expect(
      listCatalog(db, EMPTY_ACTIVITY_FILTERS, anna, NOW).activities.map((a) => a.id),
    ).toEqual([annaActivity, carolActivity]);
    expect(
      listCatalog(db, EMPTY_ACTIVITY_FILTERS, boris, NOW).activities.map((a) => a.id),
    ).toEqual([borisActivity, carolActivity]);
    expect(listCatalog(db, EMPTY_ACTIVITY_FILTERS, null, NOW).activities).toHaveLength(3);
    expect(listCatalog(db, EMPTY_ACTIVITY_FILTERS, admin, NOW).activities).toHaveLength(3);

    expect(getPublicProfile(db, anna, boris, NOW)).toBeNull();
    expect(getPublicProfile(db, boris, anna, NOW)).toBeNull();
    expect(getPublicProfile(db, carol, anna, NOW)?.id).toBe(carol);
    expect(getPublicProfile(db, anna, admin, NOW)?.id).toBe(anna);

    expectAppError(() => joinActivity(db, boris, annaActivity, NOW), "FORBIDDEN", "блокировка");
    expectAppError(() => joinActivity(db, anna, borisActivity, NOW), "FORBIDDEN", "блокировка");
    joinActivity(db, carol, annaActivity, NOW);
    joinActivity(db, carol, borisActivity, NOW);

    unblockUser(db, anna, boris);
    expect(isBlockedBetween(db, anna, boris)).toBe(false);
    expect(listBlockedUsers(db, anna)).toEqual([]);
    joinActivity(db, boris, annaActivity, NOW);
    expect(listCatalog(db, EMPTY_ACTIVITY_FILTERS, anna, NOW).activities).toHaveLength(3);
  });

  it("после начала встречи блокировка разрешена, но не даёт писать в общий чат", async () => {
    const db = makeDb();
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const id = createActivity(db, anna, meetingRaw(), NOW);
    joinActivity(db, boris, id, NOW);
    blockUser(db, boris, anna, AFTER_START);
    expect(isBlockedBetween(db, anna, boris)).toBe(true);

    const detailsForAnna = getActivityDetails(db, id, anna, AFTER_START);
    expect(detailsForAnna?.viewer.canPost).toBe(false);
    expect(detailsForAnna?.participants.map((p) => p.id)).toEqual([anna]);
    const detailsForBoris = getActivityDetails(db, id, boris, AFTER_START);
    expect(detailsForBoris?.viewer.canPost).toBe(false);
    expect(detailsForBoris?.participants.map((p) => p.id)).toEqual([boris]);
  });
});

describe("админка: жалобы, скрытие, бан", () => {
  it("разбирает жалобы, скрывает активность и закрывает связанные жалобы", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true });
    const anna = await makeUser(db);
    const boris = await makeUser(db);
    const carol = await makeUser(db);
    const event = createActivity(db, anna, eventRaw(), NOW);

    expectAppError(() => listReportsForAdmin(db, anna), "FORBIDDEN");
    expectAppError(() => adminHideActivity(db, boris, event, NOW), "FORBIDDEN");
    expectAppError(() => adminSetReportStatus(db, anna, "x", "reviewed"), "FORBIDDEN");
    expect(listReportsForAdmin(db, admin, "new")).toEqual([]);

    reportActivity(db, boris, event, { reason: "spam", comment: "Первая жалоба" }, NOW);
    reportActivity(db, carol, event, { reason: "unsafe", comment: "Вторая жалоба" }, NOW);
    reportUser(db, boris, anna, { reason: "abuse", comment: "" }, NOW);

    const fresh = listReportsForAdmin(db, admin, "new");
    expect(fresh).toHaveLength(3);
    const firstReport = fresh.find((report) => report.reason === "spam")!;
    const secondReport = fresh.find((report) => report.reason === "unsafe")!;
    const userReport = fresh.find((report) => report.targetType === "user")!;
    expect(firstReport.target).toMatchObject({
      type: "activity",
      id: event,
      kind: "event",
      hiddenAt: null,
    });
    expect(userReport.target).toMatchObject({ type: "user", id: anna, bannedAt: null });

    expect(adminSetReportStatus(db, admin, firstReport.id, "dismissed")).toBe("dismissed");
    expect(listReportsForAdmin(db, admin, "dismissed").map((r) => r.id)).toEqual([firstReport.id]);
    expect(listReportsForAdmin(db, admin, "new").map((r) => r.id).sort()).toEqual(
      [secondReport.id, userReport.id].sort(),
    );
    expect(listReportsForAdmin(db, admin, "all")).toHaveLength(3);
    const invalidStatus = expectAppError(
      () => adminSetReportStatus(db, admin, secondReport.id, "bad"),
      "VALIDATION",
    );
    expect(invalidStatus.fieldErrors?.status).toBeTruthy();
    expectAppError(() => adminSetReportStatus(db, admin, "missing", "reviewed"), "NOT_FOUND");

    adminHideActivity(db, admin, event, NOW);
    const all = listReportsForAdmin(db, admin, "all");
    expect(all.find((r) => r.id === secondReport.id)?.status).toBe("reviewed");
    expect(all.find((r) => r.id === secondReport.id)?.target).toMatchObject({
      hiddenAt: NOW.toISOString(),
    });
    expect(all.find((r) => r.id === userReport.id)?.status).toBe("new");
    adminHideActivity(db, admin, event, NOW);
    expectAppError(() => adminHideActivity(db, admin, "missing", NOW), "NOT_FOUND");

    expect(listCatalog(db, EMPTY_ACTIVITY_FILTERS, null, NOW).activities).toEqual([]);
    expect(getActivityDetails(db, event, anna, NOW)).toBeNull();
    expect(getActivityDetails(db, event, admin, NOW)?.isHidden).toBe(true);
    expect(getPublicProfile(db, anna, boris, NOW)?.activities).toEqual([]);
    expect(getPublicProfile(db, anna, admin, NOW)?.activities.map((a) => a.id)).toEqual([event]);
  });

  it("банит и разбанивает пользователя, завершает сессии и сбрасывает жалобы", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true });
    const otherAdmin = await makeUser(db, { admin: true });
    const anna = await makeUser(db);
    const boris = await makeUser(db, { email: "boris@test.local", password: "password123" });

    const before = await signIn(db, { email: "boris@test.local", password: "password123" }, NOW);
    expect(getSessionUser(db, before.token, NOW)?.id).toBe(boris);
    const resetRequest = requestPasswordReset(db, "boris@test.local", NOW);
    expect(resetRequest.token).toBeTruthy();

    const borisActivity = createActivity(db, boris, meetingRaw({ title: "Встреча Бориса" }), NOW);
    reportUser(db, anna, boris, { reason: "spam", comment: "Подозрительный профиль" }, NOW);
    expect(listReportsForAdmin(db, admin, "new")).toHaveLength(1);

    expectAppError(() => adminSetUserBanned(db, anna, boris, true, NOW), "FORBIDDEN");
    expectAppError(() => adminSetUserBanned(db, admin, admin, true, NOW), "FORBIDDEN", "самого себя");
    expectAppError(
      () => adminSetUserBanned(db, admin, otherAdmin, true, NOW),
      "FORBIDDEN",
      "администратора",
    );
    expectAppError(() => adminSetUserBanned(db, admin, "missing", true, NOW), "NOT_FOUND");

    adminSetUserBanned(db, admin, boris, true, NOW);
    expect(getSessionUser(db, before.token, NOW)).toBeNull();
    expect(
      db.prepare("SELECT COUNT(*) AS c FROM sessions WHERE user_id = ?").get(boris),
    ).toEqual({ c: 0 });
    expect(
      db.prepare("SELECT COUNT(*) AS c FROM password_reset_tokens WHERE user_id = ?").get(boris),
    ).toEqual({ c: 0 });
    expect(listReportsForAdmin(db, admin, "new")).toEqual([]);
    expect(listCatalog(db, EMPTY_ACTIVITY_FILTERS, null, NOW).activities).toEqual([]);
    expect(getActivityDetails(db, borisActivity, boris, NOW)).toBeNull();
    expect(getPublicProfile(db, boris, anna, NOW)).toBeNull();
    expect(getPublicProfile(db, boris, admin, NOW)?.bannedAt).toBe(NOW.toISOString());
    expect(db.prepare("SELECT banned_at FROM users WHERE id = ?").get(boris)).toEqual({
      banned_at: NOW.toISOString(),
    });

    const bannedLogin = await (async () => {
      try {
        await signIn(db, { email: "boris@test.local", password: "password123" }, NOW);
        return null;
      } catch (error) {
        return error as { code?: string; message?: string };
      }
    })();
    expect(bannedLogin?.code).toBe("FORBIDDEN");
    expect(bannedLogin?.message).toContain("заблокирован");

    adminSetUserBanned(db, admin, boris, true, NOW);
    adminSetUserBanned(db, admin, boris, false, NOW);
    const afterUnban = await signIn(db, { email: "boris@test.local", password: "password123" }, NOW);
    expect(afterUnban.user.id).toBe(boris);
    expect(listCatalog(db, EMPTY_ACTIVITY_FILTERS, null, NOW).activities.map((a) => a.id)).toEqual([
      borisActivity,
    ]);
    expect(getPublicProfile(db, boris, anna, NOW)?.id).toBe(boris);
  });

  it("не пускает администратора с незаполненным профилем к админ-функциям", async () => {
    const db = makeDb();
    const created = await signUp(
      db,
      { email: "unfinished-admin@test.local", password: "password123" },
      NOW,
    );
    db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(created.userId);
    expectAppError(() => listAdminUsers(db, created.userId), "FORBIDDEN", "профиль");
    expectAppError(
      () => listReportsForAdmin(db, created.userId, "new"),
      "FORBIDDEN",
      "профиль",
    );
  });

  it("показывает список пользователей только админу и считает активности и жалобы", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { name: "Админ", admin: true });
    const anna = await makeUser(db, { name: "Аня" });
    createActivity(db, anna, meetingRaw(), NOW);
    createActivity(db, anna, eventRaw(), NOW);
    reportUser(db, admin, anna, { reason: "other", comment: "" }, NOW);

    expectAppError(() => listAdminUsers(db, anna), "FORBIDDEN");
    const users = listAdminUsers(db, admin);
    expect(users).toHaveLength(2);
    expect(users[0]).toMatchObject({ id: admin, role: "admin" });
    expect(users[1]).toMatchObject({
      id: anna,
      displayName: "Аня",
      role: "user",
      activitiesCount: 2,
      reportsAgainstCount: 1,
      bannedAt: null,
    });
  });
});

describe("темы оформления", () => {
  it("хранит глобальную тему, проверяет права и откатывается к clean-blue", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true });
    const anna = await makeUser(db);

    expect(getTheme(db)).toBe("clean-blue");
    expectAppError(() => setTheme(db, anna, "tinder-red", NOW), "FORBIDDEN");
    const invalid = expectAppError(() => setTheme(db, admin, "neon", NOW), "VALIDATION");
    expect(invalid.fieldErrors?.theme).toBeTruthy();
    expect(getTheme(db)).toBe("clean-blue");

    expect(setTheme(db, admin, "tinder-red", NOW)).toBe("tinder-red");
    expect(getTheme(db)).toBe("tinder-red");

    db.prepare("UPDATE settings SET value = 'broken' WHERE key = 'theme'").run();
    expect(getTheme(db)).toBe("clean-blue");
  });
});
