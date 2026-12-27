// 出典(sources.md)の読み取り。表示と将来の Site Auditor が共用する。
import { promises as fs } from "fs";
import type { SourceItem } from "@/types";

export const SOURCE_CATEGORIES = ["公的資料", "学術資料", "報道資料", "書籍・文献", "Web資料", "体験談・伝承"] as const;

export type SourceIssueCode =
  | "invalid-date"
  | "future-date"
  | "unknown-category"
  | "unknown-field"
  | "duplicate-field"
  | "empty-value"
  | "invalid-url"
  | "broken-line";

/** value は画面に出さない元の文字列も含めて残す */
export type SourceIssue = { line: number; code: SourceIssueCode; value: string };

/** missing: ファイルなし / empty: 中身が見出しと空行だけ / unparsable: 行はあるが出典を読めない / error: 読み込み失敗 */
export type SourceStatus = "ok" | "missing" | "empty" | "unparsable" | "error";

export type SourceFile = { status: SourceStatus; items: SourceItem[]; issues: SourceIssue[] };

const FIELD = /\s*[|｜]\s*(確認日|区分|裏付け)\s*[:：]\s*/g;

export const todayInJapan = (now = new Date()) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo" }).format(now);

const isRealDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

const isWebUrl = (value: string) => {
  try {
    return ["http:", "https:"].includes(new URL(value).protocol);
  } catch {
    return false;
  }
};

type Report = (code: SourceIssueCode, value: string) => void;

const parseLink = (head: string, report: Report): SourceItem => {
  let text = head;
  // リンクの後ろに知らない項目がある場合は、リンクを活かして記録する
  const extra = text.match(/^(\[.+?\]\(.+\))\s*[|｜](.*)$/);
  if (extra) {
    report("unknown-field", extra[2].trim());
    text = extra[1];
  }

  const link = text.match(/^\[(.+?)\]\((.+)\)$/);
  if (link) {
    const [, title, url] = link;
    if (!/\s/.test(url) && isWebUrl(url)) return { title, url };
    report("invalid-url", url);
    return { title };
  }

  if (/^https?:\/\//.test(text)) {
    try {
      return { title: new URL(text).hostname, url: text };
    } catch {
      report("invalid-url", text);
      return { title: text };
    }
  }

  if (text.startsWith("[") || /\]\(|https?:\/\//.test(text)) report("broken-line", text);
  return { title: text };
};

export const parseSources = (raw: string, today = todayInJapan()): SourceFile => {
  const items: SourceItem[] = [];
  const issues: SourceIssue[] = [];
  let contentLines = 0;

  raw.replace(/^\uFEFF/, "").split(/\r?\n/).forEach((original, index) => {
    const stripped = original.trim().replace(/^[-*]\s*/, "").trim();
    if (!stripped || stripped.startsWith("#")) return;
    contentLines += 1;
    const report: Report = (code, value) => issues.push({ line: index + 1, code, value });

    const markers = [...stripped.matchAll(FIELD)];
    const head = stripped.slice(0, markers[0]?.index ?? stripped.length).trim();
    if (!head) return report("broken-line", stripped);

    const item = parseLink(head, report);
    const seen = new Set<string>();
    markers.forEach((marker, i) => {
      const key = marker[1];
      const value = stripped.slice(marker.index + marker[0].length, markers[i + 1]?.index ?? stripped.length).trim();
      if (seen.has(key)) return report("duplicate-field", `${key}: ${value}`);
      seen.add(key);
      if (!value) return report("empty-value", key);

      if (key === "確認日") {
        if (!isRealDate(value)) report("invalid-date", value);
        else if (value > today) report("future-date", value);
        else item.checkedAt = value;
      } else if (key === "区分") {
        if ((SOURCE_CATEGORIES as readonly string[]).includes(value)) item.category = value;
        else report("unknown-category", value);
      } else {
        item.supports = value;
      }
    });
    items.push(item);
  });

  const status: SourceStatus = items.length ? "ok" : contentLines ? "unparsable" : "empty";
  return { status, items, issues };
};

/** どんな失敗でも例外を投げない(記事ページの表示を止めないため) */
export const loadSources = async (filePath: string): Promise<SourceFile> => {
  try {
    return parseSources(await fs.readFile(filePath, "utf8"));
  } catch (error) {
    const status = (error as NodeJS.ErrnoException).code === "ENOENT" ? "missing" : "error";
    return { status, items: [], issues: [] };
  }
};
