// 相談窓口の番号と受付時間は src/data/hotlines.json だけで管理する。本文には {{HOTLINES}} を置く。
import data from "@/data/hotlines.json";

export const HOTLINE_TOKEN = "{{HOTLINES}}";
export const HOTLINE_STALE_DAYS = 90;
export const hotlines = data.items;
export const hotlineSource = data.source;

// 確認日のうち最も古いもの
export const hotlinesCheckedAt = () => hotlines.map((h) => h.checkedAt).sort()[0];

export const staleHotlines = (today = new Date()) =>
  hotlines.filter((h) => (today.getTime() - Date.parse(`${h.checkedAt}T00:00:00+09:00`)) / 86_400_000 > HOTLINE_STALE_DAYS);

const digits = (s: string) => s.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[^0-9]/g, "");

// 本文に直接書かれた番号(ハイフンや全角の違いは無視する)
export const hardcodedHotlines = (text: string) => {
  const found = (text.match(/[0-9０-９][0-9０-９\-－ー‐ ]{8,}[0-9０-９]/g) ?? []).map(digits);
  return hotlines.filter((h) => found.includes(digits(h.tel))).map((h) => h.tel);
};
