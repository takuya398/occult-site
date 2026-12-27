// 公開APIの入力チェック
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID.test(value);
}

/** ブラウザが作る識別子(guest_key / userKey) */
export function isClientKey(value: unknown): value is string {
  return typeof value === "string" && value.length > 0 && value.length <= 100;
}

/** JSON のオブジェクト以外(null・配列・壊れた本文)は null */
export async function readJsonObject(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await req.json();
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}
