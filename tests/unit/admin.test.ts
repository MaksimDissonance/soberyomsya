import { describe, expect, it } from "vitest";
import {
  createActivity,
  getActivityDetails,
  joinActivity,
} from "@/lib/activities/service";
import {
  adminDeleteMessage,
  listAdminChatMessages,
  listMessagesAfter,
  listRecentMessages,
  sendMessage,
} from "@/lib/chat/service";
import {
  adminHideActivity,
  adminRevokeUserSessions,
  adminSetChatClosed,
  adminSetReportStatus,
  adminUnhideActivity,
  getAdminDashboardStats,
  listAdminActivities,
} from "@/lib/admin/service";
import { listAuditActionOptions, listAuditLogs } from "@/lib/audit/service";
import { getSessionUser, signIn } from "@/lib/auth/service";
import { reportActivity } from "@/lib/reports/service";
import {
  NOW,
  expectAppError,
  makeDb,
  makeUser,
  meetingRaw,
} from "./helpers";

describe("админка: модерация чатов", () => {
  it("администратор читает чат любой активности, закрывает его и удаляет сообщения", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true, email: "admin@test.local" });
    const anna = await makeUser(db, { email: "anna@test.local", name: "Аня" });
    const boris = await makeUser(db, { email: "boris@test.local", name: "Борис" });
    const carol = await makeUser(db, { email: "carol@test.local", name: "Каролина" });

    const id = createActivity(db, anna, meetingRaw({ maxParticipants: "4" }), NOW);
    joinActivity(db, boris, id, NOW);
    joinActivity(db, carol, id, NOW);
    const hello = sendMessage(db, boris, id, "Привет, беру настолки", NOW);
    const spam = sendMessage(db, carol, id, "Рекламная ссылка", NOW);

    // Админ не участвует во встрече, но видит все сообщения.
    const messagesForAdmin = listAdminChatMessages(db, admin, id, NOW);
    expect(messagesForAdmin.map((message) => message.body)).toEqual([
      "Привет, беру настолки",
      "Рекламная ссылка",
    ]);
    expect(messagesForAdmin[0]?.author).toMatchObject({ id: boris, displayName: "Борис" });

    // Обычный участник не может пользоваться админским доступом.
    expectAppError(() => listAdminChatMessages(db, anna, id, NOW), "FORBIDDEN");
    expectAppError(() => adminSetChatClosed(db, anna, id, true, NOW), "FORBIDDEN");
    expectAppError(() => adminDeleteMessage(db, anna, spam.id, NOW), "FORBIDDEN");
    expectAppError(() => listAdminChatMessages(db, admin, "missing", NOW), "NOT_FOUND");
    expectAppError(() => adminSetChatClosed(db, admin, "missing", true, NOW), "NOT_FOUND");
    expectAppError(() => adminDeleteMessage(db, admin, 999_999, NOW), "NOT_FOUND");

    // Закрытие чата: участники читают историю, но писать не могут.
    adminSetChatClosed(db, admin, id, true, NOW);
    expect(listMessagesAfter(db, boris, id, 0, NOW)).toMatchObject({
      canPost: false,
      readOnlyReason: "closed",
    });
    expect(getActivityDetails(db, id, boris, NOW)).toMatchObject({
      isChatClosed: true,
      viewer: { canPost: false },
    });
    expectAppError(
      () => sendMessage(db, boris, id, "Ещё одно сообщение", NOW),
      "FORBIDDEN",
      "закрыто администратором",
    );
    expect(listRecentMessages(db, boris, id, NOW).map((message) => message.body)).toEqual([
      "Привет, беру настолки",
      "Рекламная ссылка",
    ]);

    // Удалять отдельные сообщения можно и при закрытом чате.
    expect(adminDeleteMessage(db, admin, spam.id, NOW)).toBe(id);
    expect(listAdminChatMessages(db, admin, id, NOW).map((message) => message.id)).toEqual([
      hello.id,
    ]);

    // Повторное закрытие и повторное открытие безопасны.
    adminSetChatClosed(db, admin, id, true, NOW);
    adminSetChatClosed(db, admin, id, false, NOW);
    expect(listMessagesAfter(db, boris, id, 0, NOW)).toMatchObject({
      canPost: true,
      readOnlyReason: null,
    });
    expect(sendMessage(db, boris, id, "Снова можно писать", NOW).body).toBe(
      "Снова можно писать",
    );

    const actions = listAuditLogs(db, { limit: 50 }).items.map((entry) => entry.action);
    expect(actions).toContain("admin.chat_close");
    expect(actions).toContain("admin.chat_open");
    expect(actions).toContain("admin.message_delete");
  });
});

describe("админка: журнал действий и расширенные возможности", () => {
  it("пишет ключевые действия в журнал и умеет фильтровать его", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true, email: "admin@test.local" });
    const anna = await makeUser(db, { email: "anna@test.local", name: "Аня" });
    const boris = await makeUser(db, { email: "boris@test.local", name: "Борис" });

    await signIn(db, { email: "anna@test.local", password: "password123" }, NOW);
    const id = createActivity(db, anna, meetingRaw({ title: "Настолки для проверки" }), NOW);
    joinActivity(db, boris, id, NOW);
    reportActivity(db, boris, id, { reason: "spam", comment: "Проверка журнала" }, NOW);
    const report = db.prepare("SELECT id FROM reports").get() as { id: string };

    adminSetReportStatus(db, admin, report.id, "reviewed", NOW);
    adminHideActivity(db, admin, id, NOW);
    adminSetChatClosed(db, admin, id, true, NOW);

    const all = listAuditLogs(db, { limit: 100 });
    const actionList = all.items.map((entry) => entry.action);
    expect(actionList).toEqual(
      expect.arrayContaining([
        "auth.register",
        "auth.login",
        "activity.create",
        "activity.join",
        "report.create",
        "admin.report_status",
        "admin.activity_hide",
        "admin.chat_close",
      ]),
    );

    const filtered = listAuditLogs(db, { action: "admin.activity_hide" });
    expect(filtered.total).toBe(1);
    expect(filtered.items[0]).toMatchObject({
      actionLabel: "Скрытие активности",
      actorEmail: "admin@test.local",
      targetType: "activity",
      targetId: id,
    });
    expect(filtered.items[0]?.summary).toContain("Настолки для проверки");

    const searched = listAuditLogs(db, { query: "Настолки для проверки" });
    expect(searched.total).toBeGreaterThanOrEqual(2);
    expect(searched.items.every((entry) => entry.summary.includes("Настолки для проверки"))).toBe(
      true,
    );

    const page = listAuditLogs(db, { limit: 2, offset: 1 });
    expect(page.items).toHaveLength(2);
    expect(page.total).toBe(all.total);

    const options = listAuditActionOptions(db);
    expect(options.find((option) => option.action === "admin.activity_hide")).toMatchObject({
      label: "Скрытие активности",
      count: 1,
    });
  });

  it("показывает статистику, список активностей, скрывает/возвращает и завершает сессии", async () => {
    const db = makeDb();
    const admin = await makeUser(db, { admin: true, email: "admin@test.local" });
    const anna = await makeUser(db, { email: "anna@test.local", name: "Аня" });
    const boris = await makeUser(db, { email: "boris@test.local", name: "Борис" });

    const login = await signIn(
      db,
      { email: "anna@test.local", password: "password123" },
      new Date(NOW.getTime() + 60_000),
    );
    const id = createActivity(db, anna, meetingRaw({ title: "Тайные настолки" }), NOW);
    joinActivity(db, boris, id, NOW);

    expectAppError(() => listAdminActivities(db, anna), "FORBIDDEN");
    expectAppError(() => getAdminDashboardStats(db, anna, NOW), "FORBIDDEN");
    expectAppError(() => adminUnhideActivity(db, anna, id, NOW), "FORBIDDEN");
    expectAppError(() => adminRevokeUserSessions(db, anna, boris, NOW), "FORBIDDEN");

    adminHideActivity(db, admin, id, NOW);
    const hidden = listAdminActivities(db, admin, "Тайные");
    expect(hidden).toHaveLength(1);
    expect(hidden[0]).toMatchObject({
      title: "Тайные настолки",
      participantsCount: 2,
      messagesCount: 0,
    });
    expect(hidden[0]?.hiddenAt).toBe(NOW.toISOString());
    expect(listAdminActivities(db, admin, "несуществующее")).toEqual([]);

    adminUnhideActivity(db, admin, id, NOW);
    expect(listAdminActivities(db, admin, "Тайные")[0]?.hiddenAt).toBeNull();

    adminSetChatClosed(db, admin, id, true, NOW);

    const sessionsBefore = (
      db.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(anna) as {
        count: number;
      }
    ).count;
    expect(sessionsBefore).toBeGreaterThanOrEqual(1);
    expect(adminRevokeUserSessions(db, admin, anna, new Date(NOW.getTime() + 120_000))).toBe(
      sessionsBefore,
    );
    expect(getSessionUser(db, login.token, new Date(NOW.getTime() + 120_000))).toBeNull();
    expect(
      db.prepare("SELECT COUNT(*) AS count FROM sessions WHERE user_id = ?").get(anna),
    ).toEqual({ count: 0 });
    expectAppError(() => adminRevokeUserSessions(db, admin, "missing", NOW), "NOT_FOUND");

    const stats = getAdminDashboardStats(db, admin, NOW);
    expect(stats).toMatchObject({
      usersCount: 3,
      upcomingActivities: 1,
      hiddenActivities: 0,
      totalMessages: 0,
      closedChats: 1,
    });
    expect(
      listAuditLogs(db, { action: "admin.sessions_revoke" }).items[0]?.summary,
    ).toContain("Аня");
  });
});
