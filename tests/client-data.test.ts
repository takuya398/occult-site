import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { listEntities, listLegends, listMysteries } from "../src/lib/list-data";
import stories from "../src/data/json/stories.json";

// クライアント側へ非公開データが混ざらないことを確認する。
const SRC = path.join(__dirname, "../src");

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)],
  );

const resolve = (from: string, spec: string) => {
  const base = spec.startsWith("@/") ? path.join(SRC, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  return ["", ".ts", ".tsx", "/index.ts", "/index.tsx"].map((x) => base + x).find((f) => existsSync(f) && /\.(tsx?|json)$/.test(f)) ?? null;
};

// 型だけの import は除き、値として読み込むファイルをたどる
const imports = (file: string) =>
  [...readFileSync(file, "utf8").matchAll(/^\s*(?:import|export)\s+(?!type\b)(?:[^"';]*?from\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']/gm)]
    .map((m) => resolve(file, m[1] ?? m[2]))
    .filter((f): f is string => f !== null);

test("クライアント部品から data/json が読み込まれない", () => {
  const clients = files(SRC).filter((f) => /\.tsx?$/.test(f) && /^["']use client["']/m.test(readFileSync(f, "utf8")));
  assert.ok(clients.length > 0);
  for (const entry of clients) {
    const seen = new Set<string>();
    const queue = [entry];
    while (queue.length > 0) {
      const file = queue.pop()!;
      if (seen.has(file)) continue;
      seen.add(file);
      assert.ok(!file.includes(`${path.sep}data${path.sep}json${path.sep}`), `${path.relative(SRC, entry)} -> ${path.relative(SRC, file)}`);
      // Server Actions はサーバー側に残るため、その先はたどらない
      if (file !== entry && !file.endsWith(".json") && /^["']use server["']/.test(readFileSync(file, "utf8"))) continue;
      if (!file.endsWith(".json")) queue.push(...imports(file));
    }
  }
});

test("一覧へ渡すのは公開記事だけで、本文や出典を含まない", () => {
  const items = [...listMysteries(), ...listEntities(), ...listLegends()];
  assert.ok(items.length > 0);
  for (const item of items) {
    assert.equal(item.status, "published", item.slug);
    for (const key of ["contentMd", "source", "sources", "faq", "credibilityReason"]) assert.ok(!(key in item), `${item.slug}: ${key}`);
  }
  const hidden = stories.filter((s) => s.status !== "published").map((s) => s.slug);
  assert.ok(!listLegends().some((s) => hidden.includes(s.slug)));
});
