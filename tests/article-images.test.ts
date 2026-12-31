import assert from "node:assert/strict";
import { test } from "node:test";
import { getAllLatest } from "../src/lib/server-loaders";
import { getSpotEntriesFromArticles } from "../src/lib/spot-articles";

test("表紙が未設定の記事に、URLを推測した画像を出さない", async () => {
  const spots = await getSpotEntriesFromArticles();
  const covers = new Map(spots.map((spot) => [spot.slug, spot.coverImage?.src]));
  for (const item of await getAllLatest(1000)) {
    if (item.category === "spots") assert.equal(item.cover, covers.get(item.slug), item.slug);
  }
});

test("外部の写真を使う記事は、作者とライセンスを表示する", async () => {
  const spots = await getSpotEntriesFromArticles();
  for (const slug of ["yawatanoyabushirazu", "aokigahara", "akigase-park", "samukawa-shuraku", "old-inunaki-tunnel"]) {
    const spot = spots.find((item) => item.slug === slug);
    assert.match(spot?.coverImage?.credit ?? "", /写真: .+ \/ CC BY/, slug);
    assert.match(spot?.content ?? "", /## 画像のクレジット[\s\S]+commons\.wikimedia\.org[\s\S]+creativecommons\.org/, slug);
  }
});
