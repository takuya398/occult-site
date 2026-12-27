import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { loadSources, parseSources, todayInJapan } from "../src/lib/sources";

const parse = (line: string) => parseSources(line, "2026-12-27");
const one = (line: string) => parse(line).items[0];
const codes = (line: string) => parse(line).issues.map((i) => i.code);

test("旧形式はそのまま読める", () => {
  assert.deepEqual(one("- [名前](https://example.com/a)"), { title: "名前", url: "https://example.com/a" });
  assert.deepEqual(one("[名前](https://example.com/a)"), { title: "名前", url: "https://example.com/a" });
  assert.deepEqual(one("- https://example.com/a"), { title: "example.com", url: "https://example.com/a" });
  assert.deepEqual(one("- 書籍名 朝日新聞社"), { title: "書籍名 朝日新聞社" });
});

test("新形式と全角記号、一部だけの指定", () => {
  assert.deepEqual(one("- [名前](https://example.com/a) | 確認日: 2026-12-27 | 区分: 報道資料 | 裏付け: A | B の事実"), {
    title: "名前", url: "https://example.com/a", checkedAt: "2026-12-27", category: "報道資料", supports: "A | B の事実",
  });
  assert.deepEqual(one("- 書籍名 ｜ 区分：書籍・文献"), { title: "書籍名", category: "書籍・文献" });
});

test("( ) や [ ] や | を含む行", () => {
  assert.equal(one("- [千歳楼](https://ja.wikipedia.org/wiki/A_(B))").url, "https://ja.wikipedia.org/wiki/A_(B)");
  assert.equal(one("- [地球岬 [室蘭市]](https://example.com/)").title, "地球岬 [室蘭市]");
  assert.equal(one("- [A | B](https://example.com/) | 区分: Web資料").title, "A | B");
});

test("不正な日付・区分は表示せず、元の値を記録する", () => {
  for (const [value, code] of [["2026-02-30", "invalid-date"], ["2026/12/01", "invalid-date"], ["2026-12-28", "future-date"]]) {
    const result = parse(`- [a](https://example.com) | 確認日: ${value}`);
    assert.equal(result.items[0].checkedAt, undefined);
    assert.deepEqual(result.issues, [{ line: 1, code, value }]);
  }
  assert.equal(one("- a | 区分: 噂").category, undefined);
  assert.deepEqual(codes("- a | 区分: 噂"), ["unknown-category"]);
  assert.deepEqual(codes("- a | 区分: Web資料 | 区分: 公的資料 | 裏付け:"), ["duplicate-field", "empty-value"]);
});

test("日付の基準は日本時間", () => {
  assert.equal(todayInJapan(new Date("2026-12-26T14:59:59Z")), "2026-12-26");
  assert.equal(todayInJapan(new Date("2026-12-26T15:00:00Z")), "2026-12-27");
});

test("危険なURLや壊れた行はリンクにせず、例外も出さない", () => {
  for (const url of ["javascript:alert(1)", "data:text/html,x", "/relative", "https://exa mple.com"]) {
    assert.equal(one(`- [a](${url})`).url, undefined, url);
    assert.deepEqual(codes(`- [a](${url})`), ["invalid-url"]);
  }
  assert.deepEqual(codes("- [a](https://example.com"), ["broken-line"]);
  assert.deepEqual(codes("- [a](https://example.com) | 確認: 2026-12-27"), ["unknown-field"]);
  assert.equal(one("- [a](https://example.com) | 確認: 2026-12-27").url, "https://example.com");
});

test("空・解析不能・ファイルなし・読み込み失敗を区別する", async () => {
  assert.equal(parse("").status, "empty");
  assert.equal(parse("# 出典\n\n").status, "empty");
  assert.equal(parse("- | 区分: Web資料").status, "unparsable");
  const dir = await mkdtemp(path.join(tmpdir(), "sources-"));
  assert.equal((await loadSources(path.join(dir, "none.md"))).status, "missing");
  await mkdir(path.join(dir, "folder.md"));
  assert.equal((await loadSources(path.join(dir, "folder.md"))).status, "error");
  await writeFile(path.join(dir, "ok.md"), "\uFEFF- [a](https://example.com)\r\n");
  assert.equal((await loadSources(path.join(dir, "ok.md"))).status, "ok");
});
