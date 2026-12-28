import { test } from "node:test";
import assert from "node:assert/strict";
import { experiencesCanonical, explicitDate, isIndexableTag, summarize } from "../src/lib/seo";

test("タグは3件以上だけ検索に載せる", () => {
  assert.equal(isIndexableTag(2), false);
  assert.equal(isIndexableTag(3), true);
});

test("体験談一覧の canonical", () => {
  assert.equal(experiencesCanonical({}), "/experiences");
  assert.equal(experiencesCanonical({ sort: "new", page: "2" }), "/experiences?page=2");
  assert.equal(experiencesCanonical({ page: "1" }), "/experiences");
  assert.equal(experiencesCanonical({ page: "abc" }), "/experiences");
  assert.equal(experiencesCanonical({ sort: "old", page: "2" }), "/experiences");
  assert.equal(experiencesCanonical({ prefecture: "東京都", page: "3" }), "/experiences");
  assert.equal(experiencesCanonical({ scare: "5" }), "/experiences");
});

test("明記された日付だけを使う", () => {
  assert.equal(explicitDate(undefined, "2026-03-03"), "2026-03-03");
  assert.equal(explicitDate("", "不明"), undefined);
});

test("summarize: 短い文はそのまま、長い文は文の区切りで切る", () => {
  assert.equal(summarize("短い説明。"), "短い説明。");
  const long = `${"あ".repeat(60)}。${"い".repeat(80)}。`;
  assert.equal(summarize(long), `${"あ".repeat(60)}。`);
  const noPeriod = `${"う".repeat(60)}、${"え".repeat(100)}`;
  assert.equal(summarize(noPeriod), `${"う".repeat(60)}…`);
  assert.ok(summarize("お".repeat(300)).length <= 120);
});
