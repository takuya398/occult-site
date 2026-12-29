import { test } from "node:test";
import assert from "node:assert/strict";
import { countIndependentTestimonies, FACT_LEVELS, parseSpotEvaluation, PHENOMENON_TAGS } from "../src/lib/spot-evaluation";
import { FACT_LEVEL_LABELS, PHENOMENON_TAG_LABELS } from "../src/lib/spot-evaluation-labels";
import { getSpotEntriesFromArticles, getSpotEntryBySlug, getSpotEvaluationIssues } from "../src/lib/spot-articles";

const official = [{ title: "市", url: "https://example.com/", checkedAt: "2026-12-29", category: "公的資料" }];
const base = { factLevel: "official", factBasis: "橋の完成年", phenomenonTags: ["rumor"], evaluatedAt: "2026-12-29" };
const run = (fm: Record<string, unknown>, sources = official) => parseSpotEvaluation(fm, sources, "2026-12-29");
const has = (fm: Record<string, unknown>, word: string, sources = official) =>
  assert.ok(run(fm, sources).errors.some((e) => e.includes(word)), `${word}: ${run(fm, sources).errors.join(" / ")}`);

test("評価項目のない既存記事はエラーにも評価にもならない", () => {
  assert.deepEqual(run({ title: "a", credibility: "S" }), { errors: [] });
});

test("正しい評価を読み取る", () => {
  const { evaluation, errors } = run(base);
  assert.deepEqual(errors, []);
  assert.equal(evaluation?.factLevel, "official");
  assert.equal(evaluation?.independentTestimonyCount, 0);
});

test("不正な値・重複・欠落・日付の形式", () => {
  has({ ...base, factLevel: "S" }, "factLevel が不正");
  has({ ...base, phenomenonTags: ["ghost"] }, "不正な値");
  has({ ...base, phenomenonTags: ["rumor", "rumor"] }, "重複");
  for (const key of ["factLevel", "factBasis", "phenomenonTags", "evaluatedAt"]) {
    const fm: Record<string, unknown> = { ...base };
    delete fm[key];
    has(fm, key);
  }
  has({ ...base, evaluatedAt: "2026/12/29" }, "YYYY-MM-DD");
  has({ ...base, evaluatedAt: "2026-02-30" }, "YYYY-MM-DD");
  has({ ...base, evaluatedAt: "2027-01-01" }, "未来");
  assert.equal(run({ ...base, factLevel: "S" }).evaluation, undefined);
});

test("確認度と出典区分の整合", () => {
  const web = [{ title: "w", url: "https://example.com/", checkedAt: "2026-12-29", category: "Web資料" }];
  has(base, "公的資料", web);
  has({ ...base, factLevel: "reported" }, "報道資料", web);
  has({ ...base, factLevel: "secondary" }, "確認日", [{ title: "w", url: "https://example.com/" } as (typeof web)[0]]);
  assert.deepEqual(run({ ...base, factLevel: "secondary" }, web).errors, []);
  assert.deepEqual(run({ ...base, factLevel: "unverified" }, []).errors, []);
});

test("証言は1件で該当し、転載は1件と数える", () => {
  const t = { speaker: "A", publisher: "誌1", url: "https://example.com/1" };
  has({ ...base, phenomenonTags: ["named"] }, "named");
  has({ ...base, testimonies: [t] }, "named がありません");
  has({ ...base, phenomenonTags: ["named"], testimonies: [{ speaker: "A" }] }, "testimonies[0]");
  assert.equal(run({ ...base, phenomenonTags: ["named"], testimonies: [t] }).evaluation?.independentTestimonyCount, 1);
  assert.equal(countIndependentTestimonies([t, { ...t, publisher: "誌2", url: "https://example.com/2" }]), 1);
  assert.equal(countIndependentTestimonies([{ ...t, origin: "x" }, { ...t, speaker: "転載者", origin: "x" }]), 1);
  assert.equal(countIndependentTestimonies([t, { ...t, speaker: "B" }]), 2);
  // 同じ発言者でも別の体験は origin を分ければ別に数える
  assert.equal(countIndependentTestimonies([{ ...t, origin: "x" }, { ...t, origin: "y" }]), 2);
});

test("評価データは照合済みの30記事にあり、問題なく読める", async () => {
  const spots = await getSpotEntriesFromArticles();
  assert.ok(spots.length >= 130);
  assert.equal(spots.filter((s) => s.evaluation).length, 30);
  assert.deepEqual(await getSpotEvaluationIssues(), []);
});

test("非公開の記事は一覧にも個別取得にも出ない", async () => {
  const spots = await getSpotEntriesFromArticles();
  assert.ok(!spots.some((s) => s.slug === "kyu-sobu-hospital"));
  assert.equal(await getSpotEntryBySlug("kyu-sobu-hospital"), null);
});

test("表示ラベルはすべての確認度とタグにある", () => {
  assert.deepEqual(Object.keys(FACT_LEVEL_LABELS), [...FACT_LEVELS]);
  assert.deepEqual(Object.keys(PHENOMENON_TAG_LABELS), [...PHENOMENON_TAGS]);
});
