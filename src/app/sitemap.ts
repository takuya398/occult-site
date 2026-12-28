import type { MetadataRoute } from "next";
import { readFileSync } from "fs";
import path from "path";
import { loadLegends, loadEntities, loadMysteries } from "@/loaders";
import { TAG_SLUG_MAP } from "@/data/uma-tag-slugs";
import { PREFECTURE_ORDER } from "@/constants/prefectures";
import { getSpotEntriesFromArticles } from "@/lib/spot-articles";
import { createAdminClient, isPreviewWithoutDb } from "@/lib/supabase-admin";
import { buildExperienceUrl } from "@/lib/experiences/slugify";
import { SITE_URL, explicitDate, isIndexableTag } from "@/lib/seo";

// 体験談の追加を反映するため、1時間ごとに作り直す
export const revalidate = 3600;

type Entry = MetadataRoute.Sitemap[number];

function page(url: string, priority: number, changeFrequency: Entry["changeFrequency"], lastModified?: string): Entry {
  return { url: `${SITE_URL}${url}`, priority, changeFrequency, ...(lastModified ? { lastModified } : {}) };
}

// 一覧用の日付は Git や更新時刻で補われるため、原稿に書かれた日付を直接読む
function spotDate(slug: string): string | undefined {
  try {
    const source = readFileSync(path.join(process.cwd(), "articles", slug, "index.md"), "utf8");
    const frontmatter = source.split(/^---\s*$/m)[1] ?? "";
    const field = (name: string) =>
      frontmatter.match(new RegExp(`^${name}:\\s*["']?([^"'\\r\\n]+)`, "m"))?.[1].trim();
    return explicitDate(field("updatedAt"), field("publishedAt"), field("date"));
  } catch {
    return undefined;
  }
}

// DBが読めないときは体験談を除いて sitemap を作る
async function experiencePages(): Promise<Entry[]> {
  if (isPreviewWithoutDb()) return [];
  try {
    const { data, error } = await createAdminClient()
      .from("experiences")
      .select("story_no, slug")
      .eq("status", "published");
    if (error) throw error;
    return (data ?? []).map((e) => page(buildExperienceUrl(e.story_no, e.slug), 0.6, "monthly"));
  } catch (error) {
    console.error("sitemap: 体験談を取得できませんでした", error);
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const spots = await getSpotEntriesFromArticles();
  const entities = loadEntities();
  const prefectures = new Set(spots.map((s) => s.pref).filter(Boolean));

  const fixed = [
    page("", 1.0, "daily"),
    page("/spots", 0.9, "weekly"),
    page("/legends", 0.9, "weekly"),
    page("/entities", 0.9, "weekly"),
    page("/mysteries", 0.9, "weekly"),
    page("/ranking", 0.8, "daily"),
    page("/tags", 0.5, "weekly"),
    page("/experiences", 0.8, "daily"),
    page("/about", 0.3, "yearly"),
    page("/contact", 0.3, "yearly"),
    page("/privacy-policy", 0.3, "yearly"),
  ];

  const articles = [
    ...spots.map((s) => page(`/spots/${s.slug}`, 0.7, "monthly", spotDate(s.slug))),
    ...[
      ["legends", loadLegends()] as const,
      ["entities", entities] as const,
      ["mysteries", loadMysteries()] as const,
    ].flatMap(([kind, items]) =>
      items.map((item) => {
        const dates = item as { updatedAt?: string; publishedAt?: string };
        return page(`/${kind}/${item.slug}`, 0.7, "monthly", explicitDate(dates.updatedAt, dates.publishedAt));
      }),
    ),
  ];

  const prefecturePages = PREFECTURE_ORDER.filter((pref) => prefectures.has(pref)).map((pref) =>
    page(`/prefectures/${encodeURIComponent(pref)}`, 0.6, "weekly"),
  );

  const tagPages = Object.entries(TAG_SLUG_MAP)
    .filter(([name]) => isIndexableTag(entities.filter((e) => e.tags.includes(name)).length))
    .map(([, slug]) => page(`/tags/${slug}`, 0.5, "weekly"));

  return [...fixed, ...articles, ...prefecturePages, ...tagPages, ...(await experiencePages())];
}
