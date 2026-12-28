import test from "node:test";
import assert from "node:assert/strict";
import { compare, dependencyFindings, duplicateFindings, internalPath, parsePage, seoFindings, structuredDataFindings } from "../scripts/audit/checks";
import { renderNotice } from "../scripts/audit/report";

const good = `<html><head><title>記事 | サイト</title><meta name="description" content="説明"/>
<link rel="canonical" href="https://occultpedia.jp/spots/a"/>
<script type="application/ld+json">{"@type":"Article","headline":"見出し","datePublished":"2026-05-27"}</script></head>
<body><h1>見出し</h1><a href="/spots?page=2">一覧</a><script>"<h1>"</script></body></html>`;
const checks = (list: { check: string }[]) => list.map((f) => f.check).sort();

test("正しいページには指摘がない", () => {
  const page = parsePage(good);
  assert.deepEqual(seoFindings("https://occultpedia.jp/spots/a", page), []);
  assert.deepEqual(structuredDataFindings("/spots/a", page.jsonLd), []);
});

test("壊れたページの問題を検出する", () => {
  const page = parsePage(`<head><meta name="robots" content="noindex"/></head><body></body>`);
  assert.deepEqual(checks(seoFindings("https://occultpedia.jp/x", page)), ["seo.canonical-missing", "seo.description-missing", "seo.h1", "seo.noindex", "seo.title-missing"]);
  assert.deepEqual(checks(structuredDataFindings("/x", ["{", `{"@type":"Article","dateModified":"2026-05-27T10:00:00"}`])), ["jsonld.date", "jsonld.parse", "jsonld.required"]);
  assert.deepEqual(checks(duplicateFindings([{ url: "/a", title: "同じ", description: "" }, { url: "/b", title: "同じ", description: "" }])), ["seo.duplicate-title"]);
});

test("画像・API・管理画面・外部は取得しない", () => {
  const origin = "https://occultpedia.jp";
  assert.equal(internalPath("/spots/?page=2#a", origin), "/spots");
  for (const href of ["/_next/image?url=x", "/api/comments", "/admin", "/og-image.jpg", "https://example.com/", "mailto:a@example.com"]) {
    assert.equal(internalPath(href, origin), null, href);
  }
});

test("依存の脆弱性を重要度に分ける", () => {
  const audit = { vulnerabilities: { next: { severity: "critical", fixAvailable: true } } };
  assert.equal(dependencyFindings(audit, true)[0].severity, "P0");
  assert.equal(dependencyFindings(audit, false)[0].severity, "P3");
  assert.throws(() => dependencyFindings({}, true));
});

test("新規・解決を分け、実行していない検査の指摘は残し、重大な新規だけ通知する", () => {
  const [crawl] = structuredDataFindings("/x", ["{"]);
  const first = compare({ findings: [] }, [crawl], ["jsonld."], "2026-12-28");
  assert.equal(first.added.length, 1);
  assert.match(renderNotice("2026-12-28", first.added), /jsonld\.parse/);
  const light = compare(first.state, [], ["health."], "2026-12-29");
  assert.equal(light.state.findings.length, 1);
  assert.equal(renderNotice("2026-12-29", light.added), "");
  const full = compare(light.state, [], ["jsonld."], "2026-12-30");
  assert.equal(full.resolved.length, 1);
  assert.equal(full.state.findings.length, 0);
});
