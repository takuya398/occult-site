import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

// article_views テーブルは存在しないため、記録と問い合わせを止めている(PR-E6、案A)。
test("閲覧数の記録と問い合わせが残っていない", () => {
  const hits = readdirSync("src", { recursive: true })
    .map(String)
    .filter((f) => /\.tsx?$/.test(f))
    .filter((f) => /article_views|\/api\/view\b|ViewTracker/.test(readFileSync(join("src", f), "utf8")));
  assert.deepEqual(hits, []);
});
