import type { FactLevel, PhenomenonTag } from "@/types";

export const FACT_LEVEL_LABELS: Record<FactLevel, string> = {
  official: "公的資料で確認",
  reported: "報道・文献で確認",
  secondary: "二次情報のみ",
  unverified: "未確認",
};

export const PHENOMENON_TAG_LABELS: Record<PhenomenonTag, string> = {
  named: "名前のある証言あり",
  rumor: "噂・伝承",
  denied: "否定情報あり",
  fiction: "創作の指摘",
};
