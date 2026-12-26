// ログイン・セッション確認・ログアウト。DB操作は SessionStore 経由(テスト可能にするため)
import { AdminConfig, createToken, hmac, safeEqual, sha256, verifyToken } from "./token";

export interface SessionStore {
  /** 試行を1件記録する。上限超過なら false(記録と判定は原子的に行う) */
  registerAttempt(ipHash: string): Promise<boolean>;
  clearAttempts(ipHash: string): Promise<void>;
  createSession(idHash: string, expiresAt: Date): Promise<void>;
  isSessionActive(idHash: string): Promise<boolean>;
  revokeSession(idHash: string): Promise<void>;
}

export type LoginResult =
  | { ok: true; token: string }
  | { ok: false; reason: "limited" | "invalid" };

export async function login(
  config: AdminConfig,
  store: SessionStore,
  password: unknown,
  ip: string,
): Promise<LoginResult> {
  const ipHash = hmac(config.secret, `ip:${ip}`);
  // パスワード照合より先に記録することで、同時リクエストでも上限を超えない
  if (!(await store.registerAttempt(ipHash))) return { ok: false, reason: "limited" };
  if (typeof password !== "string" || !safeEqual(password, config.password)) {
    return { ok: false, reason: "invalid" };
  }
  const { token, id, expiresAt } = createToken(config);
  await store.createSession(sha256(id), new Date(expiresAt * 1000));
  await store.clearAttempts(ipHash);
  return { ok: true, token };
}

export async function checkSession(config: AdminConfig | null, store: SessionStore, token: string | undefined) {
  if (!config) return false;
  const session = verifyToken(config, token);
  if (!session) return false;
  try {
    return await store.isSessionActive(sha256(session.id));
  } catch {
    return false; // DBを確認できないときは拒否
  }
}

export async function logout(config: AdminConfig | null, store: SessionStore, token: string | undefined) {
  if (!config) return;
  const session = verifyToken(config, token);
  if (session) await store.revokeSession(sha256(session.id));
}
