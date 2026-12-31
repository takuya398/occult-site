import assert from "node:assert/strict";
import { test } from "node:test";
import exclusions from "../src/data/content-audit-ignore.json";
import { applyExclusions, auditContent, isPlaceholderAlt, type AuditTarget } from "../src/lib/content-audit";
import { isRecordableDate } from "../src/lib/dates";

const ids = (target: Partial<AuditTarget>) => auditContent({ key: "spots/a", body: "", ...target }).map((issue) => issue.id);
const CC = "- 表紙: 「[写真](https://commons.wikimedia.org/wiki/File:A.jpg)」 作者 A、[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.ja)";

test("仮の説明文を見つける", () => {
  for (const alt of ["", " ", "scene1", "Scene 2", "scene_3", "cover", "image-1", "画像1", "scene1.jpg", "IMG_0123.JPG", "602fbc81-e54b-4dce-a298-63c9634782ef"]) {
    assert.ok(isPlaceholderAlt(alt), alt);
  }
  assert.deepEqual(ids({ body: "![scene1](https://x.test/a/scene1.jpg)\n![](https://x.test/b.png?v=1)" }), [
    "content.alt-placeholder|spots/a|scene1.jpg",
    "content.alt-placeholder|spots/a|b.png",
  ]);
  assert.deepEqual(ids({ coverAlt: "cover" }), ["content.alt-placeholder|spots/a|cover"]);
});

test("意味のある説明文は、短くても指摘しない", () => {
  for (const alt of ["地図", "鳥居", "夜の橋の画像", "写真を撮る人", "Mothman statue", "scene1の再現図", "1945年の写真"]) {
    assert.ok(!isPlaceholderAlt(alt), alt);
  }
  assert.deepEqual(ids({ body: "書き方の例: `![scene1](a.jpg)`\n[scene1](https://x.test)" }), []);
});

test("作者の表示と、画像のクレジットの節がそろっているか調べる", () => {
  const section = `\n\n## 画像のクレジット\n\n${CC}\n\n写真は加工していない。`;
  assert.deepEqual(ids({ coverCredit: "写真: A / CC BY 4.0" }), ["content.credit-section|spots/a"]);
  assert.deepEqual(ids({ body: "犬鳴川。写真: A / CC BY 4.0" }), ["content.credit-section|spots/a"]);
  assert.deepEqual(ids({ body: `本文${section}` }), ["content.credit-section|spots/a"]);
  assert.deepEqual(ids({ coverCredit: "写真: A / CC BY 4.0", body: `本文${section}\n\n## 動画\n\n- 項目` }), []);
  assert.deepEqual(ids({ body: `撮影: A / パブリックドメイン\n\n## 画像のクレジット\n\n- 1枚目: [掲載元](https://commons.wikimedia.org/x) 撮影 A。パブリックドメイン` }), []);
  assert.deepEqual(ids({ coverCredit: "写真: A", body: "本文\n\n## 画像のクレジット\n\n- 表紙: 作者 A、CC BY 4.0" }), ["content.credit-license|spots/a"]);
  assert.deepEqual(ids({ coverCredit: "写真: A", body: "本文\n\n## 画像のクレジット\n\n- 表紙: [写真](https://commons.wikimedia.org/x) CC BY-SA 4.0" }), ["content.credit-license|spots/a"]);
});

test("外部の写真がない記事に、クレジットを求めない", () => {
  assert.deepEqual(ids({ body: "| 写真 | 古い写真 / 新しい写真 |\n- 写真: 昼 / 夜\n心霊写真が撮れる、という噂がある。" }), []);
});

test("怪異や評価の断定を見つける", () => {
  for (const body of ["Aランクの信憑性に値する。", "ここは科学的に証明された心霊スポットだ。", "夜には必ず霊が出る。", "触れた者は確実に呪われる。"]) {
    assert.deepEqual(ids({ body }), ["content.assertion|spots/a"], body);
  }
  assert.deepEqual(ids({ summary: "間違いなく幽霊が現れる場所。" }), ["content.assertion|spots/a"]);
});

test("噂の紹介・否定・引用・事件の事実は断定としない", () => {
  for (const body of [
    "夜には必ず霊が出るという噂がある。",
    "触れると必ず呪われると語られている。",
    "必ず霊が出るわけではない。",
    "信憑性に値するとは言えません。",
    "「触れたら必ず呪われる」と書かれた札がある。",
    "> 夜には必ず霊が出る。",
    "### Q. 必ず呪われる場所ですか？",
    "必ず管理者の許可を得ること。",
    "1963年、女性が殺害された。",
    "駅前で一家4人が目撃されている。",
    "確実に霊園の開門時間を確認してください。",
  ]) {
    assert.deepEqual(ids({ body }), [], body);
  }
});

test("除外は期限まで有効で、期限切れと不要な除外を分ける", () => {
  const issues = [{ id: "a", message: "" }, { id: "b", message: "" }];
  const rules = [{ id: "a", reason: "確認待ち", expires: "2027-02-28" }, { id: "c", reason: "修正済み", expires: "2027-02-28" }];
  const now = applyExclusions(issues, rules, "2027-02-28");
  assert.deepEqual([now.blocking.map((i) => i.id), now.expired.length, now.stale.map((r) => r.id)], [["b"], 0, ["c"]]);
  assert.deepEqual(applyExclusions(issues, rules, "2027-03-01").expired.map((i) => i.id), ["a"]);
});

test("除外一覧には理由と期限がある", () => {
  for (const rule of exclusions) {
    assert.ok(rule.reason.length > 5, rule.id);
    assert.ok(isRecordableDate(rule.expires), rule.id);
  }
  assert.equal(new Set(exclusions.map((rule) => rule.id)).size, exclusions.length);
});
