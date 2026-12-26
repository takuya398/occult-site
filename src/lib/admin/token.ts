// 署名付きセッションCookie(パスワードは保存しない)
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const SESSION_TTL_SECONDS = 60 * 60 * 8;
export const LEGACY_COOKIE = "admin_token";

export type AdminConfig = { password: string; secret: string };

/** どちらかが未設定・短すぎる場合は null(呼び出し側は必ず拒否する) */
export function getAdminConfig(env: Record<string, string | undefined> = process.env): AdminConfig | null {
  const password = env.ADMIN_PASSWORD;
  const secret = env.ADMIN_SESSION_SECRET;
  if (!password || !secret || secret.length < 32) return null;
  return { password, secret };
}

export function sessionCookieName(production = process.env.NODE_ENV === "production") {
  return production ? "__Host-admin_session" : "admin_session";
}

export function sessionCookieOptions(production = process.env.NODE_ENV === "production") {
  return {
    httpOnly: true,
    secure: production,
    sameSite: "strict" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  };
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");

export const hmac = (key: string, value: string) => createHmac("sha256", key).update(value).digest("hex");

export function safeEqual(a: string, b: string) {
  return timingSafeEqual(Buffer.from(sha256(a)), Buffer.from(sha256(b)));
}

// 署名鍵にパスワードを含めるので、パスワードを変えると全セッションが無効になる
const signingKey = (c: AdminConfig) => hmac(c.secret, `session:${c.password}`);

export function createToken(config: AdminConfig, now = Date.now()) {
  const id = randomBytes(32).toString("hex");
  const expiresAt = Math.floor(now / 1000) + SESSION_TTL_SECONDS;
  const payload = `${id}.${expiresAt}`;
  return { token: `${payload}.${hmac(signingKey(config), payload)}`, id, expiresAt };
}

export function verifyToken(config: AdminConfig, token: string | undefined, now = Date.now()) {
  const parts = token?.split(".");
  if (!parts || parts.length !== 3) return null;
  const [id, exp, signature] = parts;
  if (!safeEqual(signature, hmac(signingKey(config), `${id}.${exp}`))) return null;
  const expiresAt = Number(exp);
  if (!Number.isInteger(expiresAt) || expiresAt * 1000 <= now) return null;
  return { id, expiresAt };
}
