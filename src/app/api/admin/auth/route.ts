import { type NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { login, logout } from "@/lib/admin/core";
import { clientIp, isSameOrigin } from "@/lib/admin/request";
import { sessionStore } from "@/lib/admin/store";
import { getAdminConfig, LEGACY_COOKIE, sessionCookieName, sessionCookieOptions } from "@/lib/admin/token";

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

export async function POST(req: NextRequest) {
  if (!isSameOrigin(req.headers)) return fail("Forbidden", 403);
  const config = getAdminConfig();
  if (!config) return fail("Admin is not configured", 503);

  let body: { password?: unknown } | null;
  try {
    body = await req.json();
  } catch {
    return fail("Invalid JSON", 400);
  }

  try {
    const result = await login(config, sessionStore, body?.password, clientIp(req.headers));
    if (!result.ok) {
      return result.reason === "limited" ? fail("Too many attempts", 429) : fail("Unauthorized", 401);
    }
    const cookieStore = await cookies();
    cookieStore.set(sessionCookieName(), result.token, sessionCookieOptions());
    cookieStore.delete(LEGACY_COOKIE); // 旧方式の平文パスワードCookieを消す
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("[admin/auth] login error:", e instanceof Error ? e.message : e);
    return fail("Login is unavailable", 503);
  }
}

export async function DELETE(req: NextRequest) {
  if (!isSameOrigin(req.headers)) return fail("Forbidden", 403);
  const cookieStore = await cookies();
  try {
    await logout(getAdminConfig(), sessionStore, cookieStore.get(sessionCookieName())?.value);
  } catch (e) {
    console.error("[admin/auth] logout error:", e instanceof Error ? e.message : e);
    return fail("Logout failed", 503);
  }
  // __Host- Cookie は Secure 属性付きでないと削除できない
  cookieStore.set(sessionCookieName(), "", { ...sessionCookieOptions(), maxAge: 0 });
  cookieStore.delete(LEGACY_COOKIE);
  return NextResponse.json({ ok: true });
}
