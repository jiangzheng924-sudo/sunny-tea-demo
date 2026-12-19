import { RATE_LIMIT, DAILY_CAP } from "./constants";

// ============ 内存限流（演示期够用；生产迁移 Redis 见方案说明） ============
interface Bucket {
  minute: number[];
  hour: number[];
}

const buckets = new Map<string, Bucket>();

let dailyCount = 0;
let dailyResetAt = Date.now() + 24 * 60 * 60 * 1000;

function now(): number {
  return Date.now();
}

function getBucket(key: string): Bucket {
  let b = buckets.get(key);
  if (!b) {
    b = { minute: [], hour: [] };
    buckets.set(key, b);
  }
  return b;
}

function prune(arr: number[], windowMs: number): number[] {
  const cutoff = now() - windowMs;
  return arr.filter((t) => t > cutoff);
}

export interface RateResult {
  ok: boolean;
  retryAfterSeconds?: number;
}

export function rateLimit(key: string): RateResult {
  const b = getBucket(key);
  b.minute = prune(b.minute, 60_000);
  b.hour = prune(b.hour, 3_600_000);
  if (b.minute.length >= RATE_LIMIT.perMinute) {
    return { ok: false, retryAfterSeconds: 60 };
  }
  if (b.hour.length >= RATE_LIMIT.perHour) {
    return { ok: false, retryAfterSeconds: 3600 };
  }
  b.minute.push(now());
  b.hour.push(now());
  return { ok: true };
}

export function dailyCapCheck(): boolean {
  if (now() >= dailyResetAt) {
    dailyCount = 0;
    dailyResetAt = now() + 24 * 60 * 60 * 1000;
  }
  if (dailyCount >= DAILY_CAP) return false;
  dailyCount += 1;
  return true;
}

// ============ Origin 校验 ============
export function isOriginAllowed(origin: string | null): boolean {
  const allowed = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (allowed.length === 0) return true; // 未配置白名单：放行（本地开发）
  if (!origin) return false;
  return allowed.includes(origin);
}

// ============ 脱敏与 ID ============
export function maskSecret(s: string): string {
  if (!s) return "";
  if (s.length <= 8) return "****";
  return `${s.slice(0, 4)}****${s.slice(-4)}`;
}

export function makeRequestId(prefix = "req"): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random()
    .toString(36)
    .slice(2, 8)}`;
}
