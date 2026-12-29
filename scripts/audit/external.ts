// 外部リンクの検査。取得先は外部の人が決められる値なので、接続のたびに公開アドレスかを確かめる。
import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
  ["168.63.129.16", 32], // GitHub の実行環境(Azure)の内部サービス
] as const) blocked.addSubnet(net, bits, "ipv4");

const global6 = new BlockList();
global6.addSubnet("2000::", 3, "ipv6");
const special6 = new BlockList();
for (const [net, bits] of [["2001::", 23], ["2001:db8::", 32], ["2002::", 16], ["3fff::", 20]] as const) special6.addSubnet(net, bits, "ipv6");

/** インターネット上の公開アドレスだけを許可する(IPv6 はグローバルユニキャストのみ) */
export function isPublicAddress(address: string) {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  if (family === 6) return global6.check(address, "ipv6") && !special6.check(address, "ipv6");
  return false;
}

export class BlockedUrl extends Error {}

export function assertSafeUrl(value: string): URL {
  const url = new URL(value);
  const host = url.hostname.replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new BlockedUrl("http/https 以外");
  if (url.username || url.password || url.port) throw new BlockedUrl("認証情報またはポート指定あり");
  if (isIP(host)) throw new BlockedUrl("IPアドレス直指定");
  if (!host.includes(".") || /(^|\.)(localhost|local|internal|home\.arpa)$/i.test(host)) throw new BlockedUrl("内部向けのホスト名");
  return url;
}

// 名前解決の結果を接続の直前に確かめる(確認後に解決先が変わる攻撃も防ぐ)
export const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    if (!addresses.length || !addresses.every((a) => isPublicAddress(a.address))) {
      return callback(new BlockedUrl("公開アドレスではありません"), "", 0);
    }
    if (options.all) return (callback as unknown as (e: null, a: typeof addresses) => void)(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

export type Method = "HEAD" | "GET";
export type Send = (url: URL, method: Method) => Promise<{ status: number; location: string }>;

const send: Send = (url, method) =>
  new Promise((resolve, reject) => {
    const req = (url.protocol === "https:" ? https : http).request(
      url,
      {
        method,
        agent: false,
        lookup: publicLookup,
        signal: AbortSignal.timeout(15_000),
        headers: { "user-agent": "OccultpediaSiteAuditor/1.0 (+https://occultpedia.jp/about)", accept: "text/html,*/*;q=0.8" },
      },
      (res) => {
        resolve({ status: res.statusCode ?? 0, location: res.headers.location ?? "" });
        req.destroy(); // 本文は受け取らない
      },
    );
    req.on("error", reject);
    req.end();
  });

/** ok: 正常 / gone: なくなった可能性が高い / unsure: 判定できない / unsafe: 取得してはいけない先 */
export type Outcome = { kind: "ok" | "gone" | "unsure" | "unsafe"; detail: string; status: number };

async function follow(start: string, method: Method, transport: Send): Promise<Outcome> {
  let current = start;
  for (let hop = 0; hop <= 5; hop++) {
    const url = assertSafeUrl(current); // 転送先も毎回確かめる
    const { status, location } = await transport(url, method);
    if (status >= 300 && status < 400 && location) {
      current = new URL(location, url).href;
      continue;
    }
    if (status >= 200 && status < 400) return { kind: "ok", detail: `HTTP ${status}`, status };
    return { kind: status === 404 || status === 410 ? "gone" : "unsure", detail: `HTTP ${status}`, status };
  }
  return { kind: "unsure", detail: "転送が5回を超えました", status: 0 };
}

export async function probe(start: string, transport: Send = send): Promise<Outcome> {
  try {
    const head = await follow(start, "HEAD", transport);
    // HEAD を正しく扱わないサイトがあるので、失敗は GET で確かめる。429 は追い打ちをしない
    return head.kind === "ok" || head.status === 429 ? head : await follow(start, "GET", transport);
  } catch (error) {
    if (error instanceof BlockedUrl) return { kind: "unsafe", detail: error.message, status: 0 };
    const code = (error as NodeJS.ErrnoException).code ?? (error as Error).name;
    return { kind: code === "ENOTFOUND" ? "gone" : "unsure", detail: String(code), status: 0 };
  }
}

export function youtubeId(value: string): string | null {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^(www|m)\./, "");
    if (!["youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host)) return null;
    const id = host === "youtu.be" ? url.pathname.slice(1) : url.pathname === "/watch" ? url.searchParams.get("v") : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1];
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}

/** 同じ動画の URL をまとめる */
export function linkKey(value: string): string {
  const id = youtubeId(value);
  if (id) return `https://www.youtube.com/watch?v=${id}`;
  return value.split("#")[0];
}

/** 検査する対象。自サイトと Google マップは対象外(マップは場所がなくても 200 になる) */
export function isCheckable(value: string) {
  try {
    const url = new URL(value);
    if (!/^https?:$/.test(url.protocol)) return false;
    if (/(^|\.)occultpedia\.jp$|(^|\.)occult-site\.vercel\.app$/.test(url.hostname)) return false;
    const googleMaps = /^maps\.google\./.test(url.hostname) || (/^(www\.)?google\.[a-z.]+$/.test(url.hostname) && url.pathname.startsWith("/maps"));
    return !googleMaps && url.hostname !== "maps.app.goo.gl";
  } catch {
    return false;
  }
}

export async function checkLink(key: string, transport?: Send): Promise<Outcome> {
  if (!youtubeId(key)) return probe(key, transport);
  // 削除済みの動画でも視聴ページは 200 になるため、oEmbed で確かめる
  return probe(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(key)}`, transport);
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** 同じホストには1件ずつ間隔を空けて問い合わせる。429 が返ったホストはその回はやめる */
export async function checkAll(
  keys: string[],
  check: (key: string) => Promise<Outcome> = checkLink,
  { gapMs = 2000, parallel = 5, deadlineMs = 25 * 60_000 } = {},
) {
  const hosts = new Map<string, string[]>();
  for (const key of keys) {
    let host = "";
    try {
      host = new URL(key).hostname.replace(/^www\./, "");
    } catch {}
    hosts.set(host, [...(hosts.get(host) ?? []), key]);
  }
  // 件数の多いホストから始める
  const queue = [...hosts.values()].sort((a, b) => b.length - a.length);
  const results = new Map<string, Outcome>();
  const end = Date.now() + deadlineMs;
  const worker = async () => {
    for (let list = queue.shift(); list; list = queue.shift()) {
      for (const key of list) {
        if (Date.now() > end) return;
        let result = await check(key);
        if (result.kind === "unsure" && result.status === 0) {
          await sleep(gapMs);
          result = await check(key);
        }
        results.set(key, result);
        if (result.status === 429) break;
        await sleep(gapMs);
      }
    }
  };
  await Promise.all(Array.from({ length: parallel }, worker));
  return results;
}
