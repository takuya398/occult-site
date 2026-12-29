import assert from "node:assert/strict";
import test from "node:test";
import { hardcodedHotlines, hotlines, staleHotlines } from "../src/lib/hotlines";

test("本文の番号は全角やハイフンなしでも検出する", () => {
  assert.deepEqual(hardcodedHotlines("連絡先は0120-279-338です"), ["0120-279-338"]);
  assert.deepEqual(hardcodedHotlines("０１２０－７８３－５５６"), ["0120-783-556"]);
  assert.deepEqual(hardcodedHotlines("0120061338"), ["0120-061-338"]);
  assert.deepEqual(hardcodedHotlines("{{HOTLINES}} 2026-12-29"), []);
});

test("確認日から90日を超えると警告の対象になる", () => {
  assert.equal(staleHotlines(new Date("2027-03-01T00:00:00+09:00")).length, 0);
  assert.equal(staleHotlines(new Date("2027-04-15T00:00:00+09:00")).length, hotlines.length);
});
