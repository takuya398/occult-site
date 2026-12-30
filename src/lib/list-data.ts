// 一覧のクライアント部品へ渡す公開データ。本文・出典などは渡さない。
// クライアント部品から @/loaders や data/json を読み込むと非公開分まで配信されるため禁止(tests/client-data.test.ts)。
import { loadEntities, loadLegends, loadMysteries } from "@/loaders";
import type { EntityEntry, LegendEntry, MysteryEntry } from "@/types";

type Heavy = "contentMd" | "body" | "source" | "sources" | "faq" | "credibilityReason";

export type MysteryListItem = Omit<MysteryEntry, Extract<keyof MysteryEntry, Heavy>>;
export type EntityListItem = Omit<EntityEntry, Extract<keyof EntityEntry, Heavy>>;
// 怪談は本文の冒頭を検索対象にしているため、その分だけ残す
export type LegendListItem = Omit<LegendEntry, Extract<keyof LegendEntry, Heavy>> & { body?: string };

const HEAVY: Heavy[] = ["contentMd", "body", "source", "sources", "faq", "credibilityReason"];

function strip<T extends object>(entry: T) {
  return Object.fromEntries(
    Object.entries(entry).filter(([key]) => !HEAVY.includes(key as Heavy)),
  ) as Omit<T, Extract<keyof T, Heavy>>;
}

export const listMysteries = (): MysteryListItem[] => loadMysteries().map(strip);
export const listEntities = (): EntityListItem[] => loadEntities().map(strip);
export const listLegends = (): LegendListItem[] =>
  loadLegends().map((entry) => ({ ...strip(entry), body: entry.body?.slice(0, 1200) }));
