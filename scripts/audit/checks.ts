// Site Auditor の判定。通信はしない(テストできる純粋な関数だけ)。
import { isRecordableDate } from "../../src/lib/dates";

export type Severity = "P0" | "P1" | "P2" | "P3";
export type Finding = {
  id: string;
  check: string;
  severity: Severity;
  url: string;
  evidence: string;
  suggestion: string;
  needsAI: boolean;
  autoFixable: boolean;
};

export function finding(check: string, severity: Severity, url: string, evidence: string, suggestion: string, key = ""): Finding {
  return { id: [check, url, key].filter(Boolean).join("|"), check, severity, url, evidence, suggestion, needsAI: false, autoFixable: false };
}

const decode = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

const attr = (tag: string, name: string) => {
  const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`, "i"));
  return m ? decode(m[1]) : undefined;
};

export type Page = {
  title: string;
  description: string;
  canonical: string;
  noindex: boolean;
  h1: number;
  links: string[];
  jsonLd: string[];
  images: string[];
  frames: string[];
};

/** next/image の URL は、元の画像の参照に戻す */
function imageSource(src: string) {
  if (!src.startsWith("/_next/image")) return src;
  return new URL(src, "http://x").searchParams.get("url") ?? "";
}

export function parsePage(html: string): Page {
  const jsonLd = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  // RSC のデータや埋め込みスクリプトは、タグとして数えない
  const body = html.replace(/<script[\s\S]*?<\/script>/g, "");
  const metas = body.match(/<meta\b[^>]*>/g) ?? [];
  const meta = (name: string) => metas.filter((t) => attr(t, "name") === name).map((t) => attr(t, "content") ?? "");
  const canonical = (body.match(/<link\b[^>]*>/g) ?? []).find((t) => attr(t, "rel") === "canonical");
  return {
    title: decode(body.match(/<title[^>]*>([\s\S]*?)<\/title>/)?.[1]?.trim() ?? ""),
    description: meta("description")[0]?.trim() ?? "",
    canonical: canonical ? (attr(canonical, "href") ?? "") : "",
    noindex: meta("robots").some((v) => /noindex/i.test(v)),
    h1: (body.match(/<h1[\s>]/g) ?? []).length,
    links: (body.match(/<a\b[^>]*>/g) ?? []).map((t) => attr(t, "href")).filter((h): h is string => !!h),
    jsonLd,
    images: (body.match(/<img\b[^>]*>/g) ?? []).map((t) => imageSource(attr(t, "src") ?? "")).filter(Boolean),
    frames: (body.match(/<iframe\b[^>]*>/g) ?? []).map((t) => attr(t, "src") ?? "").filter(Boolean),
  };
}

/** 監査で取得してよい内部ページのパス。画像・API・管理画面は対象外 */
export function internalPath(href: string, origin: string): string | null {
  let url: URL;
  try {
    url = new URL(href, origin);
  } catch {
    return null;
  }
  if (url.origin !== origin) return null;
  const path = url.pathname.replace(/\/+$/, "") || "/";
  if (/^\/(api|_next|admin)(\/|$)/.test(path) || /\.[a-z0-9]{2,5}$/i.test(path)) return null;
  return path;
}

const sameUrl = (a: string, b: string) => {
  const norm = (u: string) => {
    try {
      return decodeURI(u).replace(/\/+$/, "");
    } catch {
      return u.replace(/\/+$/, "");
    }
  };
  return norm(a) === norm(b);
};

/** sitemap に載せているページ(検索に出したいページ)の検査 */
export function seoFindings(url: string, page: Page): Finding[] {
  const out: Finding[] = [];
  if (page.noindex) out.push(finding("seo.noindex", "P1", url, "sitemap のページに noindex があります", "robots の指定を確認する"));
  if (!page.title) out.push(finding("seo.title-missing", "P2", url, "title がありません", "title を設定する"));
  if (!page.description) out.push(finding("seo.description-missing", "P2", url, "description がありません", "description を設定する"));
  if (!page.canonical) out.push(finding("seo.canonical-missing", "P2", url, "canonical がありません", "canonical を設定する"));
  else if (!sameUrl(page.canonical, url)) out.push(finding("seo.canonical-mismatch", "P2", url, `canonical: ${page.canonical}`, "canonical と sitemap の URL をそろえる"));
  if (page.h1 !== 1) out.push(finding("seo.h1", "P2", url, `h1 が ${page.h1} 個`, "h1 を1個にする"));
  return out;
}

export function duplicateFindings(pages: { url: string; title: string; description: string }[]): Finding[] {
  const out: Finding[] = [];
  for (const [field, severity] of [["title", "P2"], ["description", "P3"]] as const) {
    const groups = new Map<string, string[]>();
    for (const page of pages) if (page[field]) groups.set(page[field], [...(groups.get(page[field]) ?? []), page.url]);
    for (const [value, urls] of groups) {
      if (urls.length < 2) continue;
      const sorted = [...urls].sort();
      out.push(finding(`seo.duplicate-${field}`, severity, sorted[0], `${urls.length}ページで同じ${field}: ${value.slice(0, 60)}`, `ページごとに異なる${field}にする`));
    }
  }
  return out;
}

type Node = Record<string, unknown>;
const REQUIRED: Record<string, string[]> = {
  Article: ["headline"],
  BreadcrumbList: ["itemListElement"],
  ItemList: ["itemListElement"],
  WebSite: ["name", "url"],
};

export function structuredDataFindings(url: string, blocks: string[]): Finding[] {
  const out: Finding[] = [];
  blocks.forEach((block, index) => {
    let data: unknown;
    try {
      data = JSON.parse(block);
    } catch {
      out.push(finding("jsonld.parse", "P1", url, "JSON-LD を解析できません", "出力している JSON を直す", String(index)));
      return;
    }
    const nodes = (Array.isArray(data) ? data : [data]).flatMap((d) => ((d as Node)?.["@graph"] as Node[]) ?? [d as Node]);
    for (const node of nodes) {
      const type = String(node?.["@type"] ?? "");
      if (!type) out.push(finding("jsonld.type", "P1", url, "@type がありません", "@type を設定する", String(index)));
      for (const name of REQUIRED[type] ?? []) {
        if (!node[name]) out.push(finding("jsonld.required", "P1", url, `${type} に ${name} がありません`, `${name} を出力する`, `${type}.${name}`));
      }
      for (const name of ["datePublished", "dateModified"]) {
        const value = node?.[name];
        // 日付のみの値は、本人の判断で許容する(時刻を推測して足さない)
        if (value !== undefined && (typeof value !== "string" || !isRecordableDate(value))) {
          out.push(finding("jsonld.date", "P2", url, `${name}: ${String(value)}`, "日付のみ、またはタイムゾーン付きの日時にする", name));
        }
      }
    }
  });
  return out;
}

type Audit = {
  vulnerabilities?: Record<string, { severity: string; fixAvailable: unknown; via?: unknown[] }>;
};

export function dependencyFindings(audit: Audit, production: boolean): Finding[] {
  if (!audit.vulnerabilities) throw new Error("npm audit の結果が読めません");
  return Object.entries(audit.vulnerabilities).map(([name, v]) => {
    const severity: Severity = !production
      ? "P3"
      : v.severity === "critical" ? "P0" : v.severity === "high" ? "P1" : v.severity === "moderate" ? "P2" : "P3";
    const scope = production ? "prod" : "dev";
    return finding(`deps.${scope}`, severity, "package.json", `${name}: ${v.severity}`, v.fixAvailable ? "修正版へ更新する" : "修正版の公開を待つ", name);
  });
}

export type StateEntry = Finding & { firstSeen: string; ignored?: { reason: string; expires: string }; notified?: boolean };
export type LinkRecord = { fails: number; since: string; counted: string; kind: "gone" | "unsure" | "unsafe"; detail: string; page: string };
export type State = { findings: StateEntry[]; links?: Record<string, LinkRecord> };
export type Ignore = { id: string; reason: string; expires: string };

/** 試験運用中の検査。期限までは P0 以外を通知しない */
export const TRIAL: Record<string, string> = { "image.": "2027-01-25", "extlink.": "2027-03-01" };

export function isNotifiable(entry: StateEntry, today: string) {
  if (entry.ignored || (entry.severity !== "P0" && entry.severity !== "P1")) return false;
  return entry.severity === "P0" || !Object.entries(TRIAL).some(([prefix, until]) => entry.check.startsWith(prefix) && today <= until);
}

/**
 * 今回実行した検査だけを前回と比べる。実行していない検査の指摘は残す。
 * 通知は「まだ通知していないもの」が対象なので、除外や試験運用が終わった指摘も一度だけ通知される。
 */
export function compare(previous: State, current: Finding[], ran: string[], today: string, ignore: Ignore[] = []) {
  const inScope = (check: string) => ran.some((prefix) => check.startsWith(prefix));
  const before = new Map(previous.findings.map((f) => [f.id, f]));
  const unique = [...new Map(current.map((f) => [f.id, f])).values()];
  const now = new Set(unique.map((f) => f.id));
  const kept = previous.findings.filter((f) => !inScope(f.check) && !now.has(f.id));
  const active: StateEntry[] = unique.map((f) => ({ ...f, firstSeen: before.get(f.id)?.firstSeen ?? today, notified: before.get(f.id)?.notified }));
  const all = [...active, ...kept].map((entry) => {
    const rule = ignore.find((i) => i.id === entry.id && today <= i.expires);
    return { ...entry, ignored: rule ? { reason: rule.reason, expires: rule.expires } : undefined };
  });
  const notify = all.filter((f) => !f.notified && isNotifiable(f, today));
  for (const entry of notify) entry.notified = true;
  const added = all.filter((f) => !before.has(f.id) && !f.ignored);
  const resolved = previous.findings.filter((f) => inScope(f.check) && !now.has(f.id));
  const state: State = { findings: all.sort((a, b) => a.severity.localeCompare(b.severity) || a.id.localeCompare(b.id)) };
  return { state, added, resolved, notify };
}

export function imageFindings(images: Map<string, string>, exists: (path: string) => boolean): Finding[] {
  return [...images]
    .filter(([src]) => src.startsWith("/") && !src.startsWith("//") && !src.startsWith("/_next/"))
    .filter(([src]) => !exists(src.split(/[?#]/)[0]))
    .map(([src, page]) => finding("image.missing", "P1", src, `画像がありません(表示ページ ${page})`, "画像を追加するか、参照を直す"));
}

const DAY = 86_400_000;

/** 外部リンクの失敗を記録する。3日以上あけて2回続いたものだけを指摘する */
export function updateLinks(
  previous: Record<string, LinkRecord>,
  results: Map<string, { kind: string; detail: string }>,
  pages: Map<string, string>,
  today: string,
  prune: boolean,
) {
  const links: Record<string, LinkRecord> = {};
  for (const [key, record] of Object.entries(previous)) if (!prune || pages.has(key)) links[key] = record;
  for (const [key, result] of results) {
    if (result.kind === "ok") {
      delete links[key];
      continue;
    }
    const old = links[key];
    const kind = result.kind as LinkRecord["kind"];
    const counts = !old || Date.parse(today) - Date.parse(old.counted) >= 3 * DAY;
    links[key] = {
      fails: (old?.fails ?? 0) + (counts ? 1 : 0),
      since: old?.since ?? today,
      counted: counts ? today : old!.counted,
      kind,
      detail: result.detail,
      page: pages.get(key) ?? old?.page ?? "",
    };
  }
  const findings: Finding[] = [];
  for (const [key, r] of Object.entries(links)) {
    const evidence = `${r.detail}、${r.since} から(表示ページ ${r.page})`;
    if (r.kind === "unsafe") findings.push(finding("extlink.unsafe", "P2", key, evidence, "内部向けなどの URL です。リンクを確認する"));
    else if (r.fails < 2) continue;
    else if (r.kind === "gone") findings.push(finding("extlink.broken", "P2", key, evidence, "リンクを差し替えるか削除する"));
    else findings.push(finding("extlink.check", "P3", key, evidence, "ブラウザで開いて確認する"));
  }
  return { links, findings };
}
