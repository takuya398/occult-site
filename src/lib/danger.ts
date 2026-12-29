// 危険度評価(第1段階: 型と読み取り・検証のみ)。画面、ランキング、絞り込みには使わない。
// 設計: occult-docs docs/plans/2026-12-29-danger-level-criteria-design.md
import type { AccessStatus, DangerAssessment, DangerHazard, DangerLevel, SourceItem } from "@/types";
import { todayInJapan } from "./sources";
import { isRealDate } from "./spot-evaluation";

export const DANGER_HAZARDS: readonly DangerHazard[] = ["collapse", "fall", "water", "traffic", "wildlife", "disaster", "other"];
export const ACCESS_STATUSES: readonly AccessStatus[] = ["public", "conditional", "private", "no_entry", "unknown", "demolished", "closed"];

const FIELDS = ["dangerLevel", "dangerHazards", "dangerReason", "dangerArea", "accessStatus", "dangerEvaluatedAt"] as const;
const REASON_MAX = 120;
/** 4以上は公的資料か報道の、確認日のある出典が必要 */
const HIGH_LEVEL_CATEGORIES = ["公的資料", "報道資料"];

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");

const parseList = <T extends string>(value: unknown, allowed: readonly T[], name: string, errors: string[]): T[] => {
  if (!Array.isArray(value)) {
    errors.push(`${name} は配列で指定してください`);
    return [];
  }
  const invalid = value.filter((item) => !allowed.includes(item as T));
  if (invalid.length) errors.push(`${name} に不正な値があります: ${invalid.join(", ")}`);
  if (new Set(value).size !== value.length) errors.push(`${name} が重複しています`);
  return value as T[];
};

export const parseDangerAssessment = (
  frontmatter: Record<string, unknown>,
  sources: SourceItem[],
  today = todayInJapan(),
): { assessment?: DangerAssessment; errors: string[] } => {
  // 新しい項目が1つもない既存記事は対象外(旧 danger はそのまま)
  if (FIELDS.every((key) => frontmatter[key] === undefined)) return { errors: [] };

  const errors: string[] = [];
  const raw = text(String(frontmatter.dangerLevel ?? ""));
  const level: DangerLevel | undefined = raw === "unrated" ? "unrated" : /^[1-5]$/.test(raw) ? (Number(raw) as DangerLevel) : undefined;
  if (level === undefined) errors.push(raw ? `dangerLevel が不正です: ${raw}` : "dangerLevel がありません");

  const hazards = parseList(frontmatter.dangerHazards ?? [], DANGER_HAZARDS, "dangerHazards", errors);
  const accessStatus = parseList(frontmatter.accessStatus, ACCESS_STATUSES, "accessStatus", errors);
  if (Array.isArray(frontmatter.accessStatus) && accessStatus.length === 0) {
    errors.push("accessStatus は1つ以上必要です(不明は unknown)");
  }
  if (accessStatus.includes("public") && accessStatus.includes("no_entry") && !text(frontmatter.dangerArea)) {
    errors.push("public と no_entry を併記する場合は dangerArea で区域を示してください");
  }

  const reason = text(frontmatter.dangerReason);
  const area = text(frontmatter.dangerArea);
  if (reason.length > REASON_MAX) errors.push(`dangerReason は${REASON_MAX}字までです`);

  if (typeof level === "number") {
    if (!reason) errors.push("dangerReason がありません");
    if (accessStatus.includes("no_entry") && !area) errors.push("立入禁止区域を含む評価には dangerArea(対象区域)が必要です");
    if (level >= 2 && hazards.length === 0) errors.push("dangerLevel 2以上には dangerHazards が必要です");
    if (level >= 4 && !sources.some((s) => s.checkedAt && HIGH_LEVEL_CATEGORIES.includes(s.category ?? ""))) {
      errors.push(`dangerLevel 4以上には、確認日のある出典(区分: ${HIGH_LEVEL_CATEGORIES.join(" / ")})が必要です`);
    }
  }

  const evaluatedAt = text(frontmatter.dangerEvaluatedAt);
  if (!evaluatedAt) errors.push("dangerEvaluatedAt がありません");
  else if (!isRealDate(evaluatedAt)) errors.push(`dangerEvaluatedAt は YYYY-MM-DD で指定してください: ${evaluatedAt}`);
  else if (evaluatedAt > today) errors.push(`dangerEvaluatedAt が未来の日付です: ${evaluatedAt}`);

  if (errors.length || level === undefined) return { errors };
  return {
    errors,
    assessment: { level, hazards, accessStatus, evaluatedAt, ...(reason ? { reason } : {}), ...(area ? { area } : {}) },
  };
};
