import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { splitArticleTokens } from "../src/lib/article-tokens";

const types = (text: string) => splitArticleTokens(text).map((part) => part.type);

test("地図と動画はどちらが先でも置き換える", () => {
  assert.deepEqual(types("a\n{{MAP}}\nb\n{{VIDEO}}\nc"), ["text", "map", "text", "video", "text"]);
  assert.deepEqual(types("a\n{{VIDEO}}\nb\n{{MAP}}\nc"), ["text", "video", "text", "map", "text"]);
});

test("記号がない本文はそのまま、2つ目の記号は表示しない", () => {
  assert.deepEqual(splitArticleTokens("本文"), [{ type: "text", text: "本文" }]);
  assert.deepEqual(types("{{MAP}}a{{MAP}}"), ["map", "text"]);
});

test("すべての記事で、記号の文字が本文に残らない", () => {
  for (const slug of readdirSync("articles")) {
    for (const part of splitArticleTokens(readFileSync(`articles/${slug}/index.md`, "utf8"))) {
      if (part.type === "text") assert.doesNotMatch(part.text, /\{\{(?!HOTLINES\}\})/, slug);
    }
  }
});
