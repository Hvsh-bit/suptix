interface BucketEntry {
  timestamps: number[];
}

const buckets = new Map<string, BucketEntry>();

const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
let lastCleanup = Date.now();

function pruneExpired(now: number, maxWindowMs: number) {
  if (now - lastCleanup < CLEANUP_INTERVAL_MS) return;
  lastCleanup = now;
  for (const [key, entry] of buckets.entries()) {
    const active = entry.timestamps.filter((ts) => now - ts < maxWindowMs);
    if (active.length === 0) {
      buckets.delete(key);
    } else {
      entry.timestamps = active;
    }
  }
}

export interface RateLimitConfig {
  key: string;
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit({
  key,
  limit,
  windowMs,
}: RateLimitConfig): RateLimitResult {
  const now = Date.now();
  pruneExpired(now, Math.max(windowMs, 15 * 60 * 1000));

  const existing = buckets.get(key) ?? { timestamps: [] };
  const validTimestamps = existing.timestamps.filter(
    (ts) => now - ts < windowMs
  );

  if (validTimestamps.length >= limit) {
    const oldest = validTimestamps[0] ?? now;
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + windowMs - now) / 1000)
    );
    buckets.set(key, { timestamps: validTimestamps });
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  validTimestamps.push(now);
  buckets.set(key, { timestamps: validTimestamps });

  return {
    allowed: true,
    remaining: Math.max(0, limit - validTimestamps.length),
    retryAfterSeconds: 0,
  };
}

export async function checkDistributedRateLimit(params: {
  supabase: {
    rpc: (
      fn: "consume_rate_limit",
      args: {
        p_action_key: string;
        p_max_count: number;
        p_window_seconds: number;
      }
    ) => PromiseLike<{
      data: Array<{ allowed: boolean; retry_after_seconds: number }> | null;
      error: unknown;
    }>;
  };
  fallbackKey: string;
  actionKey: string;
  limit: number;
  windowSeconds: number;
}): Promise<RateLimitResult> {
  try {
    const { data, error } = await params.supabase.rpc("consume_rate_limit", {
      p_action_key: params.actionKey,
      p_max_count: params.limit,
      p_window_seconds: params.windowSeconds,
    });

    const row = Array.isArray(data) ? data[0] : null;
    if (!error && row) {
      return {
        allowed: Boolean(row.allowed),
        remaining: row.allowed ? 1 : 0,
        retryAfterSeconds: Math.max(0, Number(row.retry_after_seconds ?? 0)),
      };
    }
  } catch {
    // Fall back to process-local limiter if RPC is temporarily unreachable
  }

  return checkRateLimit({
    key: params.fallbackKey,
    limit: params.limit,
    windowMs: params.windowSeconds * 1000,
  });
}

export async function getClientIdentifier(): Promise<string> {
  try {
    const { headers } = await import("next/headers");
    const hdrs = await headers();
    const forwardedFor = hdrs.get("x-forwarded-for");
    if (forwardedFor) {
      const firstIp = forwardedFor.split(",")[0]?.trim();
      if (firstIp) return firstIp;
    }
    return hdrs.get("x-real-ip")?.trim() ?? "local-client";
  } catch {
    return "local-client";
  }
}
