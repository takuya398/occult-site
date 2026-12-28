// canonical・sitemap・noindex で共有する判定

export const SITE_URL = "https://occultpedia.jp";

/** これ未満の件数のタグページは検索に載せない */
export const TAG_MIN_ITEMS = 3;

export function isIndexableTag(count: number): boolean {
  return count >= TAG_MIN_ITEMS;
}

/** 絞り込み・並び替えは一覧の先頭に寄せ、絞り込みなしの2ページ目以降は自分のURLにする */
export function experiencesCanonical(params: {
  sort?: string;
  prefecture?: string;
  scare?: string;
  page?: string;
}): string {
  const filtered = Boolean(params.prefecture || params.scare || (params.sort && params.sort !== "new"));
  const page = Math.max(1, parseInt(params.page ?? "1", 10) || 1);
  return !filtered && page > 1 ? `/experiences?page=${page}` : "/experiences";
}

/** 記事に明記された日付だけを返す。日付がない・読めない場合は推測しない */
export function explicitDate(...values: unknown[]): string | undefined {
  for (const value of values) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString();
    if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(Date.parse(value))) {
      return value;
    }
  }
  return undefined;
}

export const SITE_NAME = "オカルトペディア";
export const HOME_TITLE = `${SITE_NAME} | 心霊スポット・都市伝説・UMA・怪事件`;
export const DEFAULT_OG_IMAGE = { url: "/og-image.jpg", width: 1200, height: 630, alt: SITE_NAME };

/** 説明文を max 字以内にする。文の区切りで切り、区切れない場合は読点+「…」 */
export function summarize(text: string, max = 120): string {
  const value = text.replace(/\s+/g, " ").trim();
  if (value.length <= max) return value;
  const sentence = value.slice(0, max).lastIndexOf("。");
  if (sentence >= 39) return value.slice(0, sentence + 1);
  const head = value.slice(0, max - 1);
  const comma = head.lastIndexOf("、");
  return `${comma >= 39 ? head.slice(0, comma) : head}…`;
}

/** 固定ページ用のメタ情報。OGP と Twitter も同じ内容にそろえる */
export function pageMetadata({ path, title, description, absolute = false }: {
  path: string;
  title: string;
  description: string;
  absolute?: boolean;
}) {
  const fullTitle = absolute ? title : `${title} | ${SITE_NAME}`;
  return {
    title: absolute ? { absolute: title } : title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website" as const,
      locale: "ja_JP",
      siteName: SITE_NAME,
      title: fullTitle,
      description,
      images: [DEFAULT_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image" as const,
      title: fullTitle,
      description,
      images: [DEFAULT_OG_IMAGE.url],
    },
  };
}
