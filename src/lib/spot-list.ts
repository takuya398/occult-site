import type { SpotEntry } from "@/types";

// 一覧画面で使う項目だけ。本文などをブラウザに送らないための型。
export type SpotListItem = Pick<
  SpotEntry,
  | "id"
  | "slug"
  | "title"
  | "ruby"
  | "summary"
  | "tags"
  | "pref"
  | "type"
  | "danger"
  | "credibility"
  | "coverImage"
  | "publishedAt"
  | "updatedAt"
>;

export function toSpotListItem(spot: SpotEntry): SpotListItem {
  const { id, slug, title, ruby, summary, tags, pref, type, danger, credibility, coverImage, publishedAt, updatedAt } =
    spot;
  return { id, slug, title, ruby, summary, tags, pref, type, danger, credibility, coverImage, publishedAt, updatedAt };
}
