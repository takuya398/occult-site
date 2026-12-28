import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { formatDateJst, formatDateTimeJst, isRecordableDate, toJstIso } from "../src/lib/dates";

test("時刻とタイムゾーンがある値は日本時間にする", () => {
  assert.equal(toJstIso("2026-12-28T15:30:05Z"), "2026-12-29T00:30:05+09:00");
  assert.equal(toJstIso("2026-12-28T10:00:00.123456+00:00"), "2026-12-28T19:00:00+09:00");
  assert.equal(formatDateJst("2026-12-28T15:30:05Z"), "2026-12-29");
  assert.equal(formatDateTimeJst("2026-12-28T15:30:05Z"), "2026/12/29(火) 00:30:05");
});

test("日付だけの値と、タイムゾーンのない値には時刻を足さない", () => {
  assert.equal(toJstIso("2026-05-27"), "2026-05-27");
  assert.equal(toJstIso("2026-05-27T10:00:00"), "2026-05-27T10:00:00");
  assert.equal(toJstIso(undefined), undefined);
  assert.equal(formatDateJst("2026-05-27"), "2026-05-27");
});

test("記録できる形は日付のみか、タイムゾーン付きの日時", () => {
  assert.equal(isRecordableDate("2026-05-27"), true);
  assert.equal(isRecordableDate("2026-12-28T19:00:00+09:00"), true);
  assert.equal(isRecordableDate("2026-12-28T19:00:00"), false);
  assert.equal(isRecordableDate("2026-13-01"), false);
});

test("心霊スポット原稿の日付は記録できる形になっている", () => {
  const bad: string[] = [];
  for (const slug of readdirSync("articles")) {
    let source: string;
    try {
      source = readFileSync(`articles/${slug}/index.md`, "utf8");
    } catch {
      continue;
    }
    const frontmatter = source.split(/^---\s*$/m)[1] ?? "";
    for (const [, name, value] of frontmatter.matchAll(/^(date|publishedAt|updatedAt):\s*["']?([^"'\r\n]*)/gm)) {
      if (!isRecordableDate(value.trim())) bad.push(`${slug} ${name}: ${value}`);
    }
  }
  assert.deepEqual(bad, []);
});
