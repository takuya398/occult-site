import assert from "node:assert/strict";
import { test } from "node:test";
import { NextRequest } from "next/server";
import { checkSession, login, logout, type SessionStore } from "../src/lib/admin/core";
import { clientIp, isBlockedPreviewWrite, isSameOrigin } from "../src/lib/admin/request";
import {
  createToken, getAdminConfig, SESSION_TTL_SECONDS, sessionCookieName, sessionCookieOptions, verifyToken,
} from "../src/lib/admin/token";
import { proxy } from "../src/proxy";

const config = { password: "test-password", secret: "s".repeat(32) };

function memoryStore() {
  const attempts = new Map<string, number>();
  const sessions = new Set<string>();
  const store: SessionStore = {
    async registerAttempt(ip) {
      const n = attempts.get(ip) ?? 0;
      if (n >= 5) return false;
      attempts.set(ip, n + 1);
      return true;
    },
    async clearAttempts(ip) { attempts.delete(ip); },
    async createSession(id) { sessions.add(id); },
    async isSessionActive(id) { return sessions.has(id); },
    async revokeSession(id) { sessions.delete(id); },
  };
  return { store, sessions };
}

test("環境変数が未設定・短すぎる場合は設定なし扱い", () => {
  assert.equal(getAdminConfig({}), null);
  assert.equal(getAdminConfig({ ADMIN_PASSWORD: "p" }), null);
  assert.equal(getAdminConfig({ ADMIN_SESSION_SECRET: config.secret }), null);
  assert.equal(getAdminConfig({ ADMIN_PASSWORD: "p", ADMIN_SESSION_SECRET: "short" }), null);
});

test("Cookie属性は HttpOnly / Secure / SameSite=Strict / 8時間", () => {
  assert.deepEqual(sessionCookieOptions(true), {
    httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 8 * 3600,
  });
  assert.equal(sessionCookieName(true), "__Host-admin_session");
});

test("改ざん・期限切れ・パスワード変更・秘密鍵変更は無効", () => {
  const { token } = createToken(config);
  assert.ok(verifyToken(config, token));
  assert.ok(!token.includes(config.password));
  const [id, exp, sig] = token.split(".");
  assert.equal(verifyToken(config, `${id}.${Number(exp) + 1}.${sig}`), null);
  assert.equal(verifyToken(config, token, Date.now() + (SESSION_TTL_SECONDS + 1) * 1000), null);
  assert.equal(verifyToken({ ...config, password: "changed" }, token), null);
  assert.equal(verifyToken({ ...config, secret: "t".repeat(32) }, token), null);
  assert.equal(verifyToken(config, undefined), null);
  assert.equal(verifyToken(config, "test-password"), null);
});

test("ログアウト後は同じCookieを使えない。未設定やDB障害も拒否", async () => {
  const { store } = memoryStore();
  const result = await login(config, store, "test-password", "1.1.1.1");
  assert.ok(result.ok);
  assert.equal(await checkSession(config, store, result.token), true);
  assert.equal(await checkSession(null, store, result.token), false);
  const broken = { ...store, isSessionActive: async () => { throw new Error("down"); } };
  assert.equal(await checkSession(config, broken, result.token), false);
  await logout(config, store, result.token);
  assert.equal(await checkSession(config, store, result.token), false);
});

test("失敗が5回続くと正しいパスワードでも拒否", async () => {
  const { store, sessions } = memoryStore();
  for (let i = 0; i < 5; i++) {
    assert.deepEqual(await login(config, store, "wrong", "2.2.2.2"), { ok: false, reason: "invalid" });
  }
  assert.deepEqual(await login(config, store, "test-password", "2.2.2.2"), { ok: false, reason: "limited" });
  assert.equal(sessions.size, 0);
});

test("CSRF・接続元IP・Preview書き込みの判定", () => {
  const h = (o: Record<string, string>) => new Headers(o);
  assert.equal(isSameOrigin(h({ origin: "https://a.test", host: "a.test" })), true);
  assert.equal(isSameOrigin(h({ origin: "https://evil.test", host: "a.test" })), false);
  assert.equal(isSameOrigin(h({ host: "a.test" })), false);
  assert.equal(isSameOrigin(h({ origin: "null", host: "a.test" })), false);
  assert.equal(clientIp(h({ "x-forwarded-for": "3.3.3.3, 4.4.4.4" })), "3.3.3.3");
  assert.equal(isBlockedPreviewWrite("preview", "POST"), true);
  assert.equal(isBlockedPreviewWrite("preview", "GET"), false);
  assert.equal(isBlockedPreviewWrite("production", "POST"), false);
});

test("proxy: 未設定は503、未認証はログインへ、Previewの書き込みは403", () => {
  const env = process.env as Record<string, string | undefined>;
  const req = (path: string, method = "GET") => new NextRequest(`https://a.test${path}`, { method });
  delete env.ADMIN_PASSWORD;
  delete env.VERCEL_ENV;
  assert.equal(proxy(req("/admin/comments")).status, 503);
  env.ADMIN_PASSWORD = config.password;
  env.ADMIN_SESSION_SECRET = config.secret;
  assert.equal(proxy(req("/admin/comments")).headers.get("location"), "https://a.test/admin/login");
  assert.equal(proxy(req("/admin/login")).status, 200);
  assert.equal(proxy(req("/api/comments", "POST")).status, 200);
  env.VERCEL_ENV = "preview";
  assert.equal(proxy(req("/api/comments", "POST")).status, 403);
  assert.equal(proxy(req("/spots/x", "POST")).status, 403);
  delete env.VERCEL_ENV;
});
