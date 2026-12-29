// 日時の扱いはここにまとめる。表示と出力は日本時間。
// 日付だけの値には時刻を足さない(実際の時刻が分からないため)。
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;
const WEEKDAYS = ["日", "月", "火", "水", "木", "金", "土"];
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

export const hasTimeAndZone = (value: string) =>
  WITH_ZONE.test(value) && !Number.isNaN(Date.parse(value));

/** 原稿に記録してよい形か(日付のみ、またはタイムゾーン付きの日時) */
export const isRecordableDate = (value: string) =>
  hasTimeAndZone(value) || (DATE_ONLY.test(value) && !Number.isNaN(Date.parse(value)));

// 日本時間の時刻を UTC の欄に入れた ISO 文字列(実行環境の時刻設定に左右されない)
const shifted = (value: string) => new Date(Date.parse(value) + JST_OFFSET_MS).toISOString();

export function toJstIso(value: string | undefined): string | undefined {
  if (!value || !hasTimeAndZone(value)) return value;
  return `${shifted(value).slice(0, 19)}+09:00`;
}

export function formatDateJst(value: string): string {
  return hasTimeAndZone(value) ? shifted(value).slice(0, 10) : value;
}

/** 例: 2026/12/29(火) 00:30:05 */
export function formatDateTimeJst(value: string): string {
  const s = shifted(value);
  const weekday = WEEKDAYS[new Date(s).getUTCDay()];
  return `${s.slice(0, 10).replace(/-/g, "/")}(${weekday}) ${s.slice(11, 19)}`;
}

/** 管理画面とコメント欄の「年/月/日 時:分」 */
export function formatMinuteJst(value: string): string {
  const s = shifted(value);
  return `${s.slice(0, 10).replace(/-/g, "/")} ${s.slice(11, 16)}`;
}
