import "server-only";
import { createHash } from "crypto";
import { createAdminClient } from "@/lib/supabase-admin";

const SALT = process.env.RATE_LIMIT_SALT ?? "default-salt";

export function hashIp(ip: string): string {
  return createHash("sha256").update(ip + SALT).digest("hex");
}

export function hashUserAgent(ua: string): string {
  return createHash("sha256").update(ua + SALT).digest("hex");
}

export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

const LIMITS = {
  experience: { count: 3, seconds: 3600 },
  comment: { count: 5, seconds: 600 },
  report: { count: 10, seconds: 3600 },
  article_comment: { count: 3, seconds: 60 },
  reaction: { count: 30, seconds: 600 },
  spot_like: { count: 30, seconds: 600 },
  comment_good: { count: 60, seconds: 600 },
};

/**
 * 上限内なら1回分を記録して true。確認と記録はDB関数内でまとめて行う。
 * DBエラー時は false(制限側に倒す)。
 */
export async function consumeRateLimit(
  actionType: keyof typeof LIMITS,
  ipHash: string,
  userAgentHash?: string,
  guestKey?: string
): Promise<boolean> {
  const { count, seconds } = LIMITS[actionType];
  const { data, error } = await createAdminClient().rpc("consume_rate_limit", {
    p_action: actionType,
    p_ip_hash: ipHash,
    p_user_agent_hash: userAgentHash ?? null,
    p_guest_key: guestKey ?? null,
    p_max: count,
    p_window_seconds: seconds,
  });
  if (error) {
    console.error("[rate-limit] rpc error:", error.message);
    return false;
  }
  return data === true;
}
