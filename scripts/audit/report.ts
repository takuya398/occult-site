import type { State, StateEntry } from "./checks";

const clean = (s: string) => s.replace(/[\r\n|`]+/g, " ").replace(/@/g, "＠").slice(0, 160);
const row = (f: StateEntry, mark: string) => `| ${f.severity} | ${mark} | ${f.check} | \`${clean(f.url)}\` | ${clean(f.evidence)} | ${clean(f.suggestion)} |`;
const HEAD = "| 重要度 | 状態 | 検査 | 対象 | 内容 | 直し方 |\n|---|---|---|---|---|---|";

export function renderReport(info: { date: string; mode: string; checkedPages: number; note?: string }, state: State, added: StateEntry[], resolved: StateEntry[]) {
  const isNew = new Set(added.map((f) => f.id));
  const open = state.findings.filter((f) => !f.ignored);
  const known = state.findings.filter((f) => f.ignored);
  const count = (s: string) => open.filter((f) => f.severity === s).length;
  const rows = open.slice(0, 300).map((f) => row(f, isNew.has(f.id) ? "新規" : "継続"));
  return [
    "# Site Auditor の結果",
    "",
    `実行: ${info.date} / 種類: ${info.mode} / 取得ページ: ${info.checkedPages}`,
    "",
    `現在の指摘: P0 ${count("P0")}件、P1 ${count("P1")}件、P2 ${count("P2")}件、P3 ${count("P3")}件。今回の新規 ${added.length}件、解決 ${resolved.length}件。既知として除外中 ${known.length}件。`,
    "",
    "全ページと画像の検査は週1回、外部リンク全件は月1回です。それ以外の実行では、前回の指摘がそのまま残ります。",
    info.note ? `\n${info.note}` : "",
    "",
    rows.length ? [HEAD, ...rows].join("\n") : "指摘はありません。",
    open.length > 300 ? `\nほか ${open.length - 300} 件は state.json を参照。` : "",
    resolved.length ? `\n## 今回解決\n\n${resolved.slice(0, 50).map((f) => `- ${f.check} ${clean(f.url)}`).join("\n")}` : "",
    known.length ? `\n## 既知として除外中\n\n${known.slice(0, 100).map((f) => `- ${f.check} \`${clean(f.url)}\` — ${clean(f.ignored!.reason)}(期限 ${f.ignored!.expires})`).join("\n")}` : "",
    "",
  ].join("\n");
}

/** 通知するのは新しい P0 と P1 だけ(P2・P3 は誤検知を調整してから) */
export function renderNotice(date: string, serious: StateEntry[]) {
  if (!serious.length) return "";
  return [`${date} の監査で、新しい重大な指摘が ${serious.length} 件あります。`, "", HEAD, ...serious.slice(0, 50).map((f) => row(f, "新規")), "", "全体は audit-reports ブランチの latest.md を参照してください。", ""].join("\n");
}
