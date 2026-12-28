import { test } from "node:test";
import assert from "node:assert/strict";
import { toSpotListItem } from "../src/lib/spot-list";

test("一覧用データは本文などを含まない", () => {
  const item = toSpotListItem({
    id: "a",
    slug: "a",
    title: "A",
    summary: "s",
    tags: ["t"],
    publishedAt: "2026-01-01",
    updatedAt: "2026-01-02",
    category: "spots",
    pref: "東京都",
    content: "長い本文",
    caution: ["注意"],
  } as never);
  assert.equal(item.pref, "東京都");
  assert.deepEqual(item.tags, ["t"]);
  assert.ok(!("content" in item));
  assert.ok(!("caution" in item));
});
