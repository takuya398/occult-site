import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { breadcrumbJsonLd, serializeJsonLd } from "../src/lib/jsonld";

test("投稿文の < をエスケープし、値は変えない", () => {
  const data = { headline: "a</script b", text: "> <!-- <ScRiPt " };
  const out = serializeJsonLd(data);
  assert.equal(out.includes("<"), false);
  assert.deepEqual(JSON.parse(out), data);
});

test("パンくずは絶対URLになり、現在のページは item を持たない", () => {
  assert.deepEqual(breadcrumbJsonLd([{ label: "トップ", href: "/" }, { label: "記事" }]).itemListElement, [
    { "@type": "ListItem", position: 1, name: "トップ", item: "https://occultpedia.jp/" },
    { "@type": "ListItem", position: 2, name: "記事" },
  ]);
});

test("JSON-LD を直接書き出すのは JsonLd 部品だけ", () => {
  const files = readdirSync("src", { recursive: true }).map(String).filter((f) => f.endsWith(".tsx"));
  const direct = files.filter((f) => readFileSync(join("src", f), "utf8").includes("application/ld+json"));
  assert.deepEqual(direct, ["components/JsonLd.tsx"]);
});
