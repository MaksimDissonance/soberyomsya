import { getDb } from "@/lib/db";
import { runActivityJobs } from "./activity-jobs";

declare global {
  var __soberyomsyaJobsState: { started: boolean; lastRun: number } | undefined;
}

function getState(): { started: boolean; lastRun: number } {
  globalThis.__soberyomsyaJobsState ??= { started: false, lastRun: 0 };
  return globalThis.__soberyomsyaJobsState;
}

/** Запускает фоновые задачи не чаще, чем раз в minIntervalMs (по умолчанию 30 секунд). */
export async function runActivityJobsThrottled(minIntervalMs = 30_000): Promise<void> {
  const state = getState();
  const nowMs = Date.now();
  if (nowMs - state.lastRun < minIntervalMs) return;
  state.lastRun = nowMs;
  try {
    await runActivityJobs(getDb(), new Date());
  } catch (error) {
    console.error("Ошибка фоновых задач:", error);
  }
}

/** Запускает периодическую обработку напоминаний и автоотмен в Node-процессе сервера. */
export function startJobScheduler(): void {
  const state = getState();
  if (state.started) return;
  state.started = true;

  const tick = () => {
    void runActivityJobsThrottled(0);
  };
  tick();
  const timer = setInterval(tick, 60_000);
  timer.unref?.();
}
