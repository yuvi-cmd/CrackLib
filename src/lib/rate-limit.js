import { ApiError } from "./http.js";

export async function rateLimit(env, bucket, limit, windowSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const threshold = now - windowSeconds;

  const row = await env.DB.prepare(
    `INSERT INTO rate_limits (bucket, count, window_start)
     VALUES (?1, 1, ?2)
     ON CONFLICT(bucket) DO UPDATE SET
       count = CASE WHEN rate_limits.window_start <= ?3 THEN 1 ELSE rate_limits.count + 1 END,
       window_start = CASE WHEN rate_limits.window_start <= ?3 THEN ?2 ELSE rate_limits.window_start END
     RETURNING count, window_start`,
  )
    .bind(bucket, now, threshold)
    .first();

  if (!row) return { remaining: limit, resetAt: now + windowSeconds };

  const remaining = Math.max(0, limit - Number(row.count));
  if (Number(row.count) > limit) {
    const retryAfter = Math.max(1, Number(row.window_start) + windowSeconds - now);
    throw new ApiError(429, "RATE_LIMITED", `Too many attempts. Try again in ${retryAfter} seconds.`);
  }
  return { remaining, resetAt: Number(row.window_start) + windowSeconds };
}
