import "server-only";
import { createAdminClient } from "@/lib/supabase-admin";
import type { SessionStore } from "./core";

function check(error: { message: string } | null) {
  if (error) throw new Error(`[admin/store] ${error.message}`);
}

export const sessionStore: SessionStore = {
  async registerAttempt(ipHash) {
    const { data, error } = await createAdminClient().rpc("admin_register_login_attempt", { p_ip_hash: ipHash });
    check(error);
    return data === true;
  },
  async clearAttempts(ipHash) {
    const { error } = await createAdminClient().from("admin_login_attempts").delete().eq("ip_hash", ipHash);
    check(error);
  },
  async createSession(idHash, expiresAt) {
    const db = createAdminClient();
    // 期限切れのセッションはログインのたびに削除する
    check((await db.from("admin_sessions").delete().lt("expires_at", new Date().toISOString())).error);
    check((await db.from("admin_sessions").insert({ id_hash: idHash, expires_at: expiresAt.toISOString() })).error);
  },
  async isSessionActive(idHash) {
    const { data, error } = await createAdminClient()
      .from("admin_sessions")
      .select("id_hash")
      .eq("id_hash", idHash)
      .gt("expires_at", new Date().toISOString())
      .maybeSingle();
    check(error);
    return data !== null;
  },
  async revokeSession(idHash) {
    const { error } = await createAdminClient().from("admin_sessions").delete().eq("id_hash", idHash);
    check(error);
  },
};
