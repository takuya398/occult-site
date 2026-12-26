// 管理画面・管理API・Server Action は必ずここを通して認証する
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { checkSession } from "./core";
import { sessionStore } from "./store";
import { getAdminConfig, sessionCookieName } from "./token";

export async function isAdmin() {
  const token = (await cookies()).get(sessionCookieName())?.value;
  return checkSession(getAdminConfig(), sessionStore, token);
}

/** ページ用 */
export async function requireAdminPage() {
  if (!(await isAdmin())) redirect("/admin/login");
}

/** Server Action 用 */
export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("Unauthorized");
}
