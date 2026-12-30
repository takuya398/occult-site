// 信憑性の2軸評価(第1段階)。型と読み取り・検証。記事ページに表示するが、順位や検索には使わない。
// 設計: occult-docs docs/plans/2026-12-29-credibility-two-axis-design.md
import type { PhenomenonTag, SourceItem, SpotEvaluation, Testimony, FactLevel } from "@/types";
import { todayInJapan } from "./sources";

export const FACT_LEVELS: readonly FactLevel[] = ["official", "reported", "secondary", "unverified"];
export const PHENOMENON_TAGS: readonly PhenomenonTag[] = ["named", "rumor", "denied", "fiction"];

const FIELDS = ["factLevel", "factBasis", "phenomenonTags", "evaluatedAt", "testimonies"] as const;

/** 事実の確認度ごとに必要な出典区分。secondary は区分を問わず1件、unverified は不要。 */
const REQUIRED_CATEGORIES: Partial<Record<FactLevel, string[]>> = {
  official: ["公的資料"],
  reported: ["報道資料", "書籍・文献", "学術資料"],
};

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

export const isRealDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

const isWebUrl = (value: string) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

/** 同じ証言の転載は origin をそろえ、同じ発言者の別の体験は origin を分ける。origin が無ければ発言者名でまとめる(掲載先が違っても1件)。 */
export const countIndependentTestimonies = (testimonies: Testimony[]) =>
  new Set(testimonies.map((t) => (t.origin ? `origin:${t.origin}` : `speaker:${t.speaker}`))).size;

const parseTestimonies = (value: unknown, errors: string[]): Testimony[] => {
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    errors.push("testimonies は配列(1行のJSON)で指定してください");
    return [];
  }
  return value.flatMap((item, index) => {
    const record = (item ?? {}) as Record<string, unknown>;
    const speaker = text(record.speaker);
    const publisher = text(record.publisher);
    const url = text(record.url);
    const origin = text(record.origin);
    if (!speaker || !publisher || !isWebUrl(url)) {
      errors.push(`testimonies[${index}] には speaker、publisher、url(http/https)が必要です`);
      return [];
    }
    return [{ speaker, publisher, url, ...(origin ? { origin } : {}) }];
  });
};

export const parseSpotEvaluation = (
  frontmatter: Record<string, unknown>,
  sources: SourceItem[],
  today = todayInJapan(),
): { evaluation?: SpotEvaluation; errors: string[] } => {
  // 評価の項目が1つもない既存記事は対象外
  if (FIELDS.every((key) => frontmatter[key] === undefined)) return { errors: [] };

  const errors: string[] = [];
  const factLevel = text(frontmatter.factLevel) as FactLevel;
  const factBasis = text(frontmatter.factBasis);
  const evaluatedAt = text(frontmatter.evaluatedAt);
  const rawTags = frontmatter.phenomenonTags;

  if (!factLevel) errors.push("factLevel がありません");
  else if (!FACT_LEVELS.includes(factLevel)) errors.push(`factLevel が不正です: ${factLevel}`);
  if (!factBasis) errors.push("factBasis がありません");

  if (!evaluatedAt) errors.push("evaluatedAt がありません");
  else if (!isRealDate(evaluatedAt)) errors.push(`evaluatedAt は YYYY-MM-DD で指定してください: ${evaluatedAt}`);
  else if (evaluatedAt > today) errors.push(`evaluatedAt が未来の日付です: ${evaluatedAt}`);

  let tags: PhenomenonTag[] = [];
  if (!Array.isArray(rawTags)) errors.push("phenomenonTags がありません(該当なしは [])");
  else {
    const invalid = rawTags.filter((tag) => !PHENOMENON_TAGS.includes(tag as PhenomenonTag));
    if (invalid.length) errors.push(`phenomenonTags に不正な値があります: ${invalid.join(", ")}`);
    if (new Set(rawTags).size !== rawTags.length) errors.push("phenomenonTags が重複しています");
    tags = rawTags as PhenomenonTag[];
  }

  const testimonies = parseTestimonies(frontmatter.testimonies, errors);
  if (tags.includes("named") && testimonies.length === 0) errors.push("named には testimonies が1件以上必要です");
  if (!tags.includes("named") && testimonies.length > 0) errors.push("testimonies があるのに named がありません");

  // 開いて確認した(確認日のある)出典だけを数える
  const checked = sources.filter((source) => source.checkedAt);
  const required = REQUIRED_CATEGORIES[factLevel];
  if (required && !checked.some((source) => required.includes(source.category ?? ""))) {
    errors.push(`factLevel ${factLevel} には、確認日のある出典(区分: ${required.join(" / ")})が必要です`);
  }
  if (factLevel === "secondary" && checked.length === 0) {
    errors.push("factLevel secondary には、確認日のある出典が必要です");
  }

  if (errors.length) return { errors };
  return {
    errors,
    evaluation: {
      factLevel,
      factBasis,
      phenomenonTags: tags,
      evaluatedAt,
      testimonies,
      independentTestimonyCount: countIndependentTestimonies(testimonies),
    },
  };
};
