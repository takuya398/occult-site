import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import http from "node:http";
import { compare, dependencyFindings, duplicateFindings, imageFindings, internalPath, parsePage, seoFindings, structuredDataFindings, updateLinks, type Ignore } from "../scripts/audit/checks";
import { assertSafeUrl, BlockedUrl, checkAll, isCheckable, isPublicAddress, linkKey, probe, publicLookup, type Outcome, type Send } from "../scripts/audit/external";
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
  assert.match(renderNotice("2026-12-28", first.notify), /jsonld\.parse/);
  const light = compare(first.state, [], ["health."], "2026-12-29");
  assert.equal(light.state.findings.length, 1);
  assert.equal(renderNotice("2026-12-29", light.notify), "");
  const full = compare(light.state, [], ["jsonld."], "2026-12-30");
  assert.equal(full.resolved.length, 1);
  assert.equal(full.state.findings.length, 0);
});

test("表示されるHTMLの画像を調べ、ないものを指摘する", () => {
  const page = parsePage(`<img src="/_next/image?url=%2Fuma%2Fa%2Fscene1.jpg&amp;w=640&amp;q=75"/><img src="/logo.png"/><img src="https://res.cloudinary.com/x.jpg"/><iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk"></iframe>`);
  assert.deepEqual(page.images, ["/uma/a/scene1.jpg", "/logo.png", "https://res.cloudinary.com/x.jpg"]);
  assert.equal(page.frames.length, 1);
  const found = imageFindings(new Map(page.images.map((src) => [src, "/entities/a"])), (p) => p === "/logo.png");
  assert.deepEqual(found.map((f) => f.id), ["image.missing|/uma/a/scene1.jpg"]);
});

test("除外中と試験中は通知せず、終わったら一度だけ通知する", () => {
  const [missing] = imageFindings(new Map([["/no.png", "/"]]), () => false);
  const ignore: Ignore[] = [{ id: missing.id, reason: "理由", expires: "2027-02-28" }];
  const known = compare({ findings: [] }, [missing], ["image."], "2026-12-28", ignore);
  assert.equal(known.added.length, 0);
  assert.equal(known.state.findings[0].ignored?.expires, "2027-02-28");
  const trial = compare({ findings: [] }, [missing], ["image."], "2026-12-28");
  assert.equal(trial.notify.length, 0);
  const after = compare(known.state, [missing], ["image."], "2027-03-01", ignore);
  assert.equal(after.notify.length, 1);
  assert.equal(compare(after.state, [missing], ["image."], "2027-03-02", ignore).notify.length, 0);
});

test("除外一覧には理由と期限があり、UMA の20件を含む", () => {
  const list: Ignore[] = JSON.parse(readFileSync("scripts/audit/ignore.json", "utf8"));
  assert.equal(list.filter((i) => i.id.startsWith("image.missing|/uma/")).length, 20);
  for (const item of list) assert.ok(item.reason && /^\d{4}-\d{2}-\d{2}$/.test(item.expires));
});

test("内部ネットワークのアドレスを許可しない", () => {
  for (const address of ["127.0.0.1", "10.1.2.3", "172.31.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "168.63.129.16", "0.0.0.0", "::1", "::", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "64:ff9b::a00:1", "2002:7f00:1::", "ff02::1"]) {
    assert.equal(isPublicAddress(address), false, address);
  }
  for (const address of ["8.8.8.8", "93.184.216.34", "2606:4700::1111"]) assert.equal(isPublicAddress(address), true, address);
  for (const url of ["ftp://example.com/", "http://127.0.0.1/", "http://2130706433/", "http://[::1]/", "http://localhost/", "http://localhost./", "http://intranet/", "http://a.internal/", "http://user:pw@example.com/", "http://example.com:8080/"]) {
    assert.throws(() => assertSafeUrl(url), BlockedUrl, url);
  }
});

test("内部への接続は、直接でも名前解決経由でも行わない", async () => {
  let hits = 0;
  const server = http.createServer((_, res) => (hits++, res.end()));
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  // どんな名前でも、解決先が内部なら接続前に止まる
  const error = await new Promise((r) => publicLookup("localhost", { all: true }, (e) => r(e)));
  assert.ok(error instanceof BlockedUrl);
  assert.equal((await probe(`http://127.0.0.1:${(server.address() as { port: number }).port}/`)).kind, "unsafe");
  assert.equal((await probe("http://redirect.example.com/", async () => ({ status: 302, location: "http://169.254.169.254/latest/" }))).kind, "unsafe");
  server.close();
  assert.equal(hits, 0);
});

test("404 は切れの候補、403 や時間切れは判定しない。HEAD の失敗は GET で確かめる", async () => {
  const fixed = (status: number): Send => async () => ({ status, location: "" });
  assert.equal((await probe("https://example.com/", fixed(404))).kind, "gone");
  assert.equal((await probe("https://example.com/", fixed(403))).kind, "unsure");
  assert.equal((await probe("https://example.com/", async (_, m) => ({ status: m === "HEAD" ? 405 : 200, location: "" }))).kind, "ok");
  assert.equal((await probe("https://example.com/", async () => { throw Object.assign(new Error(), { code: "ENOTFOUND" }); })).kind, "gone");
  assert.equal((await probe("https://example.com/", async () => { throw Object.assign(new Error(), { code: "ETIMEDOUT" }); })).kind, "unsure");
});

test("YouTube はまとめ、Google マップと自サイトは対象外", () => {
  assert.equal(linkKey("https://www.youtube-nocookie.com/embed/abcdefghijk?rel=0"), linkKey("https://youtu.be/abcdefghijk"));
  assert.equal(isCheckable("https://www.google.com/maps?q=x"), false);
  assert.equal(isCheckable("https://maps.google.co.jp/maps?q=x"), false);
  assert.equal(isCheckable("https://occultpedia.jp/spots"), false);
  assert.equal(isCheckable("https://www.google.com/search?q=x"), true);
});

test("429 が返ったホストは、その回の確認をやめる", async () => {
  const seen: string[] = [];
  const check = async (key: string): Promise<Outcome> => (seen.push(key), { kind: "unsure", detail: "HTTP 429", status: 429 });
  await checkAll(["https://a.example/1", "https://a.example/2"], check, { gapMs: 0, parallel: 2, deadlineMs: 1000 });
  assert.equal(seen.length, 1);
});

test("3日以上あけて2回続いた失敗だけを指摘し、直れば消える", () => {
  const url = "https://example.com/x";
  const pages = new Map([[url, "/spots/a"]]);
  const gone = new Map([[url, { kind: "gone", detail: "HTTP 404" }]]);
  const first = updateLinks({}, gone, pages, "2027-01-04", true);
  assert.equal(first.findings.length, 0);
  assert.equal(updateLinks(first.links, gone, pages, "2027-01-05", true).findings.length, 0);
  const second = updateLinks(first.links, gone, pages, "2027-01-11", true);
  assert.equal(second.findings[0].check, "extlink.broken");
  assert.equal(updateLinks(second.links, new Map(), pages, "2027-01-18", true).findings.length, 1);
  assert.equal(updateLinks(second.links, new Map([[url, { kind: "ok", detail: "" }]]), pages, "2027-01-18", true).findings.length, 0);
});
