// リクエストヘッダーに関する判定(CSRF・接続元IP・Preview書き込み防止)

/** ブラウザからの同一オリジンの要求だけを許可する。Origin が無い場合は拒否 */
export function isSameOrigin(headers: Headers) {
  const origin = headers.get("origin");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** Vercel はこれらのヘッダーを上書きするため、利用者は偽装できない */
export function clientIp(headers: Headers) {
  return (
    headers.get("x-vercel-forwarded-for") ??
    headers.get("x-real-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0].trim() ??
    "unknown"
  );
}

/** Preview は本番DBの公開キーを持つため、書き込みになり得る要求をすべて止める */
export function isBlockedPreviewWrite(vercelEnv: string | undefined, method: string) {
  return vercelEnv === "preview" && !["GET", "HEAD", "OPTIONS"].includes(method);
}
