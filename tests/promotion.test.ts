import assert from "node:assert/strict";
import { test } from "node:test";
import { EXCLUDED_KEYS, isPromotable } from "../src/lib/promotion";
import { getAllLatest, getDailyHeroArticle, getDailyPicks, getLatestGrouped } from "../src/lib/server-loaders";

test("除外の一覧にある記事は、すべて公開中の記事である", async () => {
  const keys = new Set((await getAllLatest(1000)).map((x) => `${x.category}:${x.slug}`));
  for (const key of EXCLUDED_KEYS) assert.ok(keys.has(key), key);
});

test("相談窓口のある記事と「自殺名所」の記事は、特集やランキングに出さない", () => {
  const base = { category: "spots", slug: "x", tags: ["橋"], content: "本文" };
  assert.equal(isPromotable(base), true);
  assert.equal(isPromotable({ ...base, content: "本文\n{{HOTLINES}}" }), false);
  assert.equal(isPromotable({ ...base, tags: ["自殺名所"] }), false);
  assert.equal(isPromotable({ ...base, slug: "ioto-tokyo" }), false);
});

test("トップの各枠で、同じ記事が重ならない", async () => {
  const hero = await getDailyHeroArticle();
  const recent = (await getAllLatest(6)).filter((x) => x.href !== hero.href).slice(0, 5);
  const shown = [hero.href, ...recent.map((x) => x.href)];
  const picks = await getDailyPicks(shown);
  const all = (await getLatestGrouped(12, [...shown, ...picks.map((x) => x.href)])).all;
  const hrefs = [...shown, ...picks.map((x) => x.href), ...all.map((x) => x.href)];
  assert.equal(picks.length, 3);
  assert.equal(all.length > 0, true);
  assert.equal(new Set(hrefs).size, hrefs.length);
});

test("一覧用のカードに本文を含めない", async () => {
  const grouped = await getLatestGrouped(12);
  for (const card of [...grouped.all, ...(await getDailyPicks([]))]) assert.equal("content" in card, false);
});
