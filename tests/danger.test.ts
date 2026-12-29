import assert from "node:assert/strict";
import { test } from "node:test";
import { parseDangerAssessment } from "../src/lib/danger";

const official = [{ title: "市", url: "https://example.com/", checkedAt: "2026-12-29", category: "公的資料" }];
const web = [{ ...official[0], category: "Web資料" }];
const base = { dangerLevel: 3, dangerHazards: ["traffic"], dangerReason: "歩道がない。", accessStatus: ["public"], dangerEvaluatedAt: "2026-12-29" };
const run = (fm: Record<string, unknown>, sources = official) => parseDangerAssessment(fm, sources, "2026-12-29");
const has = (fm: Record<string, unknown>, word: string, sources = official) =>
  assert.ok(run(fm, sources).errors.some((e) => e.includes(word)), `${word}: ${run(fm, sources).errors.join(" / ")}`);

test("新項目のない既存記事は対象外", () => {
  assert.deepEqual(run({ danger: 5 }), { errors: [] });
});

test("正しい評価と未評価を読み取る", () => {
  assert.equal(run(base).assessment?.level, 3);
  const unrated = run({ dangerLevel: "unrated", accessStatus: ["unknown"], dangerEvaluatedAt: "2026-12-29" });
  assert.deepEqual(unrated.errors, []);
  assert.equal(unrated.assessment?.level, "unrated");
});

test("不正な値と欠落", () => {
  has({ ...base, dangerLevel: 6 }, "dangerLevel が不正");
  has({ ...base, dangerHazards: ["ghost"] }, "不正な値");
  has({ ...base, accessStatus: [] }, "1つ以上");
  has({ ...base, dangerReason: "" }, "dangerReason がありません");
  has({ ...base, dangerHazards: [] }, "dangerHazards が必要");
  has({ ...base, dangerEvaluatedAt: "2027-01-01" }, "未来");
});

test("立入禁止区域の評価は対象区域が必要", () => {
  has({ ...base, accessStatus: ["no_entry"] }, "dangerArea");
  assert.equal(run({ ...base, accessStatus: ["no_entry"], dangerArea: "トンネル内部" }).assessment?.area, "トンネル内部");
});

test("4以上は公的資料か報道が必要", () => {
  has({ ...base, dangerLevel: 4 }, "確認日のある出典", web);
  assert.deepEqual(run({ ...base, dangerLevel: 4 }).errors, []);
});
