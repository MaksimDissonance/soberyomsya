interface RateBucket {
  count: number;
  resetAt: number;
}

declare global {
  var __soberyomsyaRateBuckets: Map<string, RateBucket> | undefined;
}

function getBuckets(): Map<string, RateBucket> {
  globalThis.__soberyomsyaRateBuckets ??= new Map();
  return globalThis.__soberyomsyaRateBuckets;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
}

/**
 * Простое ограничение частоты действий в памяти процесса.
 * Для одного Node-сервера этого достаточно; при переходе на несколько серверов
 * счётчики нужно перенести в общее хранилище (например, Redis/PostgreSQL).
 */
export function checkRateLimit(
  key: string,
  limit: number,
  windowMs: number,
  nowMs: number = Date.now(),
): RateLimitResult {
  const buckets = getBuckets();
  if (buckets.size > 5000) {
    for (const [bucketKey, bucket] of buckets) {
      if (bucket.resetAt <= nowMs) buckets.delete(bucketKey);
    }
  }

  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= nowMs) {
    buckets.set(key, { count: 1, resetAt: nowMs + windowMs });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (existing.count >= limit) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - nowMs) / 1000)),
    };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

/** Сброс счётчиков (используется в тестах). */
export function resetRateLimits(): void {
  getBuckets().clear();
}
