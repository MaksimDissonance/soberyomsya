export const AUDIT_ACTION_LABELS = {
  "auth.register": "Регистрация",
  "auth.login": "Вход",
  "auth.logout": "Выход",
  "auth.password_reset": "Сброс пароля",
  "auth.delete_account": "Удаление аккаунта",
  "activity.create": "Создание активности",
  "activity.join": "Присоединение",
  "activity.leave": "Выход из активности",
  "activity.cancel": "Отмена активности",
  "activity.transfer": "Передача роли",
  "activity.auto_cancel": "Автоотмена",
  "activity.attendance": "Отметка явки",
  "report.create": "Жалоба",
  "user.block": "Блокировка пользователя",
  "user.unblock": "Разблокировка пользователя",
  "admin.report_status": "Статус жалобы",
  "admin.activity_hide": "Скрытие активности",
  "admin.activity_unhide": "Возврат активности",
  "admin.user_ban": "Бан пользователя",
  "admin.user_unban": "Разбан пользователя",
  "admin.verify_organizer": "Проверка организатора",
  "admin.unverify_organizer": "Снятие проверки",
  "admin.chat_close": "Закрытие чата",
  "admin.chat_open": "Открытие чата",
  "admin.message_delete": "Удаление сообщения",
  "admin.sessions_revoke": "Завершение сессий",
} as const;

export type AuditAction = keyof typeof AUDIT_ACTION_LABELS;

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action as AuditAction] ?? action;
}
