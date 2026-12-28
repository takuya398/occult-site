// 使い方: tsx scripts/audit/run.ts --mode light|full|external [--base URL] [--state 前回のstate.json] [--out 出力先]
// サイトは読み取るだけ。HTML と sitemap だけを取得し、画像・スクリプトは読み込まない(アクセス解析に混ざらない)。
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import {
  compare, dependencyFindings, duplicateFindings, finding, internalPath, parsePage,
  imageFindings, seoFindings, structuredDataFindings, updateLinks, type Finding, type Ignore, type State,
} from "./checks";
import { checkAll, isCheckable, linkKey } from "./external";
import { renderNotice, renderReport } from "./report";

const SITE = "https://occultpedia.jp";
const KEY_PATHS = ["/", "/spots", "/legends", "/entities", "/mysteries", "/ranking", "/tags", "/experiences", "/about"];
const MAX_PAGES = 1000;
const DELAY_MS = 800;

const { values } = parseArgs({
  options: {
    mode: { type: "string", default: "light" },
    base: { type: "string", default: SITE },
    state: { type: "string" },
    out: { type: "string", default: "audit-out" },
  },
});
const mode = values.mode === "full" || values.mode === "external" ? values.mode : "light";
const base = new URL(values.base!).origin;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Res = { status: number; text: string; location: string; blocked: boolean };

async function get(path: string): Promise<Res> {
  // 一時的な失敗で通知しないよう、失敗は1回だけやり直す
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(base + path, {
        redirect: "manual",
        signal: AbortSignal.timeout(20_000),
        headers: { "user-agent": "OccultpediaSiteAuditor/1.0 (+https://occultpedia.jp/about)" },
      });
      const out = {
        status: res.status,
        text: await res.text(),
        location: res.headers.get("location") ?? "",
        blocked: res.status === 429 || res.headers.has("x-vercel-mitigated"),
      };
      if ((res.status >= 500 || out.blocked) && attempt === 0) {
        await sleep(5000);
        continue;
      }
      return out;
    } catch (error) {
      if (attempt > 0) return { status: 0, text: String(error).slice(0, 200), location: "", blocked: false };
      await sleep(5000);
    }
  }
}

const publicDir = resolve("public");
function exists(src: string) {
  let path = src;
  try {
    path = decodeURIComponent(src);
  } catch {}
  const file = join(publicDir, path);
  return file.startsWith(publicDir + sep) && existsSync(file);
}

async function main() {
  const previous: State = (() => {
    try {
      return JSON.parse(readFileSync(values.state!, "utf8"));
    } catch (error) {
      if (values.state && (error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      return { findings: [] };
    }
  })();
  const ignore: Ignore[] = JSON.parse(readFileSync(new URL("./ignore.json", import.meta.url), "utf8"));
  const date = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 19) + "+09:00";
  const today = date.slice(0, 10);
  let links = previous.links ?? {};
  let note = "";
  const findings: Finding[] = [];
  const ran = ["health.", "deps."];
  let checkedPages = 0;
  let blocked = 0;
  const fetched = new Map<string, Res>();
  const load = async (path: string) => {
    let res = fetched.get(path);
    if (!res) {
      res = await get(path);
      fetched.set(path, res);
      checkedPages++;
      if (res.blocked) blocked++;
      await sleep(DELAY_MS);
    }
    return res;
  };

  // 稼働
  const sitemap = await load("/sitemap.xml");
  const paths = [...sitemap.text.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1].replace(/&amp;/g, "&")).pathname.replace(/\/+$/, "") || "/");
  if (sitemap.status !== 200 || paths.length === 0) {
    findings.push(finding("health.sitemap", "P0", "/sitemap.xml", `HTTP ${sitemap.status}、URL ${paths.length}件`, "sitemap の生成を確認する"));
  }
  const robots = await load("/robots.txt");
  if (robots.status !== 200) findings.push(finding("health.robots", "P1", "/robots.txt", `HTTP ${robots.status}`, "robots.txt を確認する"));
  else if (/^disallow:\s*\/\s*$/im.test(robots.text)) findings.push(finding("health.robots", "P0", "/robots.txt", "サイト全体が Disallow です", "robots の設定を直す"));
  for (const path of KEY_PATHS) {
    const res = await load(path);
    if (res.status !== 200) {
      findings.push(finding("health.page", res.status === 0 || res.status >= 500 ? "P0" : "P1", path, res.status ? `HTTP ${res.status}` : res.text, "本番の状態とデプロイを確認する"));
    } else if (parsePage(res.text).noindex) {
      findings.push(finding("health.noindex", "P0", path, "主要ページに noindex があります", "robots の指定を確認する"));
    }
  }

  // 依存パッケージ
  for (const production of [true, false]) {
    const args = ["audit", "--json", ...(production ? ["--omit=dev"] : [])];
    let output: string;
    try {
      output = execFileSync("npm", args, { encoding: "utf8", maxBuffer: 20_000_000 });
    } catch (error) {
      output = (error as { stdout?: string }).stdout ?? ""; // 脆弱性があると終了コードが 1 になる
    }
    const results = dependencyFindings(JSON.parse(output), production);
    if (production) findings.push(...results);
    else {
      const prod = new Set(findings.filter((f) => f.check === "deps.prod").map((f) => f.id.split("|").pop()));
      findings.push(...results.filter((f) => !prod.has(f.id.split("|").pop())));
    }
  }

  // データと出典の検査(既存の npm run validate)
  ran.push("data.");
  try {
    execFileSync("npm", ["run", "validate"], { encoding: "utf8", stdio: "pipe" });
  } catch (error) {
    const e = error as { stdout?: string; stderr?: string };
    findings.push(finding("data.validate", "P1", "src/data", `${e.stdout ?? ""}${e.stderr ?? ""}`.trim().slice(-200), "npm run validate の指摘を直す"));
  }

  // 全ページ
  if (mode !== "light" && paths.length) {
    const images = new Map<string, string>(); // 参照 → 最初に見つけたページ
    const external = new Map<string, string>();
    let failedPages = 0;
    ran.push("link.", "seo.", "jsonld.");
    const queue = [...new Set(paths)];
    const linkedFrom = new Map<string, string>();
    const inSitemap = new Set(queue);
    const summaries: { url: string; title: string; description: string }[] = [];
    for (let i = 0; i < queue.length && i < MAX_PAGES; i++) {
      if (blocked > 5) break;
      const path = queue[i];
      const res = await load(path);
      const from = linkedFrom.get(path);
      if (res.status >= 300 && res.status < 400) {
        const target = internalPath(res.location, base);
        if (inSitemap.has(path)) findings.push(finding("link.redirect-in-sitemap", "P2", path, `HTTP ${res.status} → ${res.location}`, "sitemap には転送先を載せる"));
        if (target && !queue.includes(target)) queue.push(target);
        continue;
      }
      if (res.status !== 200) {
        failedPages++;
        const where = from ? `(リンク元 ${from})` : "(sitemap)";
        findings.push(finding("link.broken", "P1", path, `${res.status ? `HTTP ${res.status}` : "応答なし"} ${where}`, "リンクを直すか、ページを戻す"));
        continue;
      }
      const page = parsePage(res.text);
      for (const href of page.links) {
        const next = internalPath(href, base) ?? internalPath(href, SITE);
        if (next && !queue.includes(next)) {
          queue.push(next);
          linkedFrom.set(next, path);
        }
      }
      for (const src of page.images) if (!images.has(src)) images.set(src, path);
      for (const href of [...page.links, ...page.frames]) {
        if (!/^https?:\/\//.test(href) || !isCheckable(href)) continue;
        const key = linkKey(href);
        if (!external.has(key)) external.set(key, path);
      }
      findings.push(...structuredDataFindings(path, page.jsonLd));
      if (inSitemap.has(path)) {
        findings.push(...seoFindings(SITE + (path === "/" ? "" : path), page).map((f) => ({ ...f, url: path, id: `${f.check}|${path}` })));
        summaries.push({ url: path, title: page.title, description: page.description });
      }
    }
    findings.push(...duplicateFindings(summaries));

    // 取得できないページがある回は、画像やリンクが消えたと判断しない
    const complete = failedPages === 0 && blocked === 0 && queue.length <= MAX_PAGES;
    if (complete) ran.push("image.");
    findings.push(...imageFindings(images, exists));

    // external は全件、full は前回失敗したものだけを確かめ直す
    const targets = [...external.keys()].filter((key) => mode === "external" || key in links);
    const results = await checkAll(targets);
    const failed = [...results.values()].filter((r) => r.kind === "gone" || r.kind === "unsure").length;
    const counts = [...results.values()].reduce((c, r) => ({ ...c, [r.kind]: (c[r.kind] ?? 0) + 1 }), {} as Record<string, number>);
    note = `外部リンク: 表示 ${external.size}件、今回の確認 ${results.size}/${targets.length}件、内訳 ${JSON.stringify(counts)}`;
    if (mode === "external" && results.size >= 20 && failed > results.size * 0.2) {
      note += "。失敗が2割を超えたため、今回の外部リンクの結果は使いません。";
    } else {
      const updated = updateLinks(links, results, external, today, complete);
      links = updated.links;
      findings.push(...updated.findings);
      ran.push("extlink.");
    }
    note += `。再確認待ち ${Object.values(links).filter((l) => l.fails < 2 && l.kind !== "unsafe").length}件。`;
  }

  // 監査が遮断されたときは、ページの指摘を信用せず、1件にまとめる
  let results = findings;
  let scope = ran;
  if (blocked > 5) {
    results = [
      ...findings.filter((f) => /^(deps|data)\./.test(f.check)),
      finding("health.blocked", "P1", "/", `${blocked}回のアクセスが制限されました`, "Vercel のBot対策の記録を確認する"),
    ];
    scope = ["deps.", "data.", "health.blocked"];
  }

  const { state, added, resolved, notify } = compare(previous, results, scope, today, ignore);
  state.links = links;
  mkdirSync(values.out!, { recursive: true });
  const write = (name: string, body: string) => writeFileSync(`${values.out}/${name}`, body);
  write("state.json", JSON.stringify(state, null, 1));
  write("run.json", JSON.stringify({ date, mode, checkedPages, note, added, resolved }, null, 1));
  write("latest.md", renderReport({ date, mode, checkedPages, note }, state, added, resolved));
  write("notice.md", renderNotice(today, notify));
  console.log(`mode=${mode} pages=${checkedPages} findings=${state.findings.length} new=${added.length} resolved=${resolved.length} notify=${notify.length}`);
  if (note) console.log(note);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
