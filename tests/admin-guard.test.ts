// 認証の付け忘れを防ぐ: 管理画面・管理API・管理用 Server Action を追加したら必ずここを通る
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  );
const count = (source: string, pattern: RegExp) => source.match(pattern)?.length ?? 0;

test("ログイン以外の管理ページは認証を確認する", () => {
  for (const file of files("src/app/admin").filter((f) => f.endsWith("page.tsx"))) {
    if (file.includes(join("admin", "login"))) continue;
    assert.match(readFileSync(file, "utf8"), /await requireAdminPage\(\)/, file);
  }
});

test("管理APIと管理用 Server Action は関数ごとに認証を確認する", () => {
  const api = files("src/app/api/admin").filter((f) => !f.includes(join("admin", "auth")));
  for (const file of api) {
    const s = readFileSync(file, "utf8");
    const handlers = count(s, /export async function (POST|PATCH|PUT|DELETE|GET)\b/g);
    assert.equal(count(s, /await isAdmin\(\)/g), handlers, file);
    assert.equal(count(s, /isSameOrigin\(req\.headers\)/g), handlers, file);
  }
  for (const file of files("src/app/admin").filter((f) => f.endsWith("actions.ts"))) {
    const s = readFileSync(file, "utf8");
    assert.equal(count(s, /await requireAdmin\(\)/g), count(s, /export async function/g), file);
  }
});
