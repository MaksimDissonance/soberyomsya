"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import Link from "next/link";
import { Loader2, MessageCircle, SendHorizontal } from "lucide-react";
import { sendMessageAction } from "@/app/actions/chat";
import type { ChatMessageView, ChatReadOnlyReason } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Avatar } from "@/components/ui/avatar";
import { NoticeBanner } from "@/components/ui/notice-banner";

function mergeMessages(
  existing: ChatMessageView[],
  incoming: ChatMessageView[],
): ChatMessageView[] {
  const byId = new Map<number, ChatMessageView>();
  for (const message of existing) byId.set(message.id, message);
  for (const message of incoming) byId.set(message.id, message);
  return Array.from(byId.values()).sort((a, b) => a.id - b.id);
}

function ChatMessageItem({
  message,
  own,
}: {
  message: ChatMessageView;
  own: boolean;
}) {
  return (
    <li className={cn("flex gap-2.5", own && "flex-row-reverse")}>
      {!own && (
        <Link
          href={`/users/${message.author.id}`}
          className="mt-1 shrink-0 rounded-full no-underline"
          aria-label={`Профиль: ${message.author.displayName}`}
        >
          <Avatar
            name={message.author.displayName}
            avatarConfig={message.author.avatarConfig}
            avatarImage={message.author.avatarImage}
            seed={message.author.id}
            size={30}
          />
        </Link>
      )}
      <div className={cn("flex min-w-0 max-w-[84%] flex-col", own && "items-end")}>
        {!own && (
          <p className="mb-1 text-xs font-bold text-ink">
            <Link href={`/users/${message.author.id}`} className="text-ink no-underline hover:underline">
              {message.author.displayName}
            </Link>
          </p>
        )}
        <div
          className={cn(
            "rounded-[20px] px-3.5 py-2.5 text-left text-sm leading-relaxed",
            own ? "chat-bubble-own" : "chat-bubble-other",
          )}
          style={{ overflowWrap: "anywhere" }}
        >
          <span className="whitespace-pre-wrap break-words">{message.body}</span>
        </div>
        <p className={cn("mt-1 text-[0.68rem] text-muted", own && "text-right")}>
          {own ? "Вы · " : ""}
          {message.timeLabel}
        </p>
      </div>
    </li>
  );
}

export function ChatPanel({
  activityId,
  currentUserId,
  initialMessages,
  initialReadOnlyReason,
}: {
  activityId: string;
  currentUserId: string;
  initialMessages: ChatMessageView[];
  initialReadOnlyReason: ChatReadOnlyReason | null;
}) {
  const [messages, setMessages] = useState<ChatMessageView[]>(initialMessages);
  const [readOnlyReason, setReadOnlyReason] = useState<ChatReadOnlyReason | null>(
    initialReadOnlyReason,
  );
  const canPost = readOnlyReason === null;
  const [accessLost, setAccessLost] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const listRef = useRef<HTMLOListElement | null>(null);
  const lastIdRef = useRef<number>(
    initialMessages.reduce((max, message) => Math.max(max, message.id), 0),
  );

  useEffect(() => {
    const max = messages.reduce((acc, message) => Math.max(acc, message.id), 0);
    if (max > lastIdRef.current) lastIdRef.current = max;
    const list = listRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages]);

  useEffect(() => {
    let stopped = false;
    let inFlight = false;

    const poll = async () => {
      if (stopped || inFlight || document.hidden) return;
      inFlight = true;
      try {
        const response = await fetch(
          `/api/activities/${activityId}/messages?after=${lastIdRef.current}`,
          { cache: "no-store" },
        );
        if (response.status === 401 || response.status === 403 || response.status === 404) {
          stopped = true;
          setAccessLost(true);
          return;
        }
        if (!response.ok) return;
        const data = (await response.json()) as {
          messages: ChatMessageView[];
          canPost: boolean;
          readOnlyReason?: ChatReadOnlyReason | null;
        };
        setReadOnlyReason(
          data.readOnlyReason !== undefined
            ? data.readOnlyReason
            : data.canPost
              ? null
              : "cancelled",
        );
        if (data.messages.length > 0) {
          setMessages((previous) => mergeMessages(previous, data.messages));
        }
      } catch {
        // Временная сетевая ошибка: следующий опрос попробует снова.
      } finally {
        inFlight = false;
      }
    };

    const timer = window.setInterval(() => {
      void poll();
    }, 4000);

    return () => {
      stopped = true;
      window.clearInterval(timer);
    };
  }, [activityId]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = body.trim();
    if (!trimmed) {
      setError("Сообщение не может быть пустым");
      return;
    }
    setError(null);
    startTransition(async () => {
      const result = await sendMessageAction({ activityId, body: trimmed });
      if (result.ok) {
        setMessages((previous) => mergeMessages(previous, [result.message]));
        setBody("");
        return;
      }
      setError(result.message);
      if (result.code === "UNAUTHENTICATED" || result.code === "NOT_FOUND") {
        setAccessLost(true);
      }
      if (result.code === "FORBIDDEN" && result.message.includes("только для чтения")) {
        setReadOnlyReason("cancelled");
      }
      if (result.code === "FORBIDDEN" && result.message.includes("закрыто администратором")) {
        setReadOnlyReason("closed");
      }
      if (result.code === "FORBIDDEN" && result.message.includes("блокировка")) {
        setReadOnlyReason("blocked");
      }
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  if (accessLost) {
    return (
      <NoticeBanner tone="warning">
        Доступ к обсуждению изменился: возможно, вы вышли из активности или ваша сессия
        завершилась. Обновите страницу.
      </NoticeBanner>
    );
  }

  return (
    <div className="space-y-4">
      {messages.length === 0 ? (
        <div
          className="flex flex-col items-center gap-2 rounded-[var(--radius-control)] border border-dashed px-4 py-8 text-center"
          style={{ borderColor: "var(--border)" }}
        >
          <MessageCircle size={26} className="text-accent" aria-hidden="true" />
          <p className="text-sm font-semibold text-ink">Сообщений пока нет</p>
          <p className="max-w-sm text-sm leading-relaxed text-muted">
            Напишите первым — например, как вас узнать при встрече или что взять с собой.
          </p>
        </div>
      ) : (
        <ol
          ref={listRef}
          className="chat-scroll space-y-4 pr-1"
          aria-label="Сообщения обсуждения"
          aria-live="polite"
          aria-relevant="additions"
        >
          {messages.map((message) => (
            <ChatMessageItem
              key={message.id}
              message={message}
              own={message.author.id === currentUserId}
            />
          ))}
        </ol>
      )}

      {canPost ? (
        <form onSubmit={handleSubmit} className="space-y-2">
          <label htmlFor="chat-message" className="sr-only">
            Сообщение
          </label>
          <div className="flex items-end gap-2">
            <textarea
              id="chat-message"
              name="message"
              rows={1}
              maxLength={1000}
              value={body}
              onChange={(event) => setBody(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Напишите участникам…"
              className="textarea max-h-32 min-h-[48px] flex-1 resize-none py-3"
              disabled={pending}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "chat-error" : undefined}
            />
            <button
              type="submit"
              className="btn btn-primary h-[48px] w-[48px] shrink-0 px-0"
              disabled={pending || !body.trim()}
              aria-label="Отправить сообщение"
              title="Отправить сообщение"
            >
              {pending ? (
                <Loader2 size={18} className="animate-spin" aria-hidden="true" />
              ) : (
                <SendHorizontal size={18} aria-hidden="true" />
              )}
            </button>
          </div>
          {error && (
            <p id="chat-error" className="field-error" role="alert">
              {error}
            </p>
          )}
          <p className="hint">Enter — отправить, Shift+Enter — новая строка.</p>
        </form>
      ) : (
        <p
          className="rounded-[var(--radius-control)] px-4 py-3 text-sm leading-relaxed"
          style={{ background: "var(--surface-2)", color: "var(--muted)" }}
          role="status"
        >
          {readOnlyReason === "blocked"
            ? "Нельзя отправлять сообщения: у вас есть блокировка с одним из участников. История сообщений доступна для чтения."
            : readOnlyReason === "closed"
              ? "Обсуждение закрыто администратором: читать сообщения можно, писать — нельзя."
              : "Обсуждение доступно только для чтения: активность отменена."}
        </p>
      )}
    </div>
  );
}
