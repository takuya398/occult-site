import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { hardcodedHotlines, staleHotlines, HOTLINE_STALE_DAYS } from "./lib/hotlines";
import { applyExclusions, auditContent, type AuditTarget } from "./lib/content-audit";
import { isRecordableDate } from "./lib/dates";
import { todayInJapan } from "./lib/sources";
import storiesData from "./data/json/stories.json";
import umasData from "./data/json/uma.json";
import entitiesData from "./data/json/entities.json";
import mysteriesData from "./data/json/mysteries.json";
import contentExclusions from "./data/content-audit-ignore.json";
import { TAGS } from "./data/tags";
import { UMA_TAG_CATEGORIES } from "./data/uma-tags";
import { MYSTERY_TAGS } from "./data/mystery-tags";
import { normalizeMedia } from "./lib/media";
import { getSpotEntriesFromArticles, getSpotEvaluationIssues } from "./lib/spot-articles";
import type { BaseEntry, EmbedMedia, ImageMedia } from "./types";

const tagSet = new Set<string>(TAGS as readonly string[]);
const umaTagSet = new Set<string>(
  Object.values(UMA_TAG_CATEGORIES).flatMap((cat) => [...cat.tags] as string[])
);
const mysteryTagSet = new Set<string>(MYSTERY_TAGS as readonly string[]);
const slugSet = new Set<string>();
const errors: string[] = [];

const isString = (value: unknown): value is string => typeof value === "string";
const isNonEmptyString = (value: unknown): value is string =>
  isString(value) && value.trim().length > 0;

const isValidDate = (value: unknown) => {
  if (!isNonEmptyString(value)) return false;
  return isRecordableDate(value);
};

const isImage = (value: unknown): value is ImageMedia => {
  if (!value || typeof value !== "object") return false;
  const image = value as ImageMedia;
  return (
    image.type === "image" &&
    isNonEmptyString(image.src) &&
    isNonEmptyString(image.alt)
  );
};

const validateImages = (images: unknown, context: string) => {
  if (images === undefined) return;
  if (!Array.isArray(images)) {
    errors.push(`${context} images は配列である必要があります`);
    return;
  }
  images.forEach((item, index) => {
    if (!isImage(item)) {
      errors.push(`${context} images[${index}] の形式が不正です`);
      return;
    }
    if (!/^https?:\/\//.test(item.src) && !item.src.startsWith("/")) {
      errors.push(`${context} images[${index}].src が不正です`);
    }
  });
};

const validateCover = (cover: unknown, context: string) => {
  if (cover === undefined) return;
  if (!isImage(cover)) {
    errors.push(`${context} coverImage の形式が不正です`);
    return;
  }
  if (!/^https?:\/\//.test(cover.src) && !cover.src.startsWith("/")) {
    errors.push(`${context} coverImage.src が不正です`);
  }
};

const validateEmbeds = (embeds: unknown, context: string) => {
  if (embeds === undefined) return;
  if (!Array.isArray(embeds)) {
    errors.push(`${context} embeds は配列である必要があります`);
    return;
  }
  embeds.forEach((item, index) => {
    if (!item || typeof item !== "object") {
      errors.push(`${context} embeds[${index}] の形式が不正です`);
      return;
    }
    const embed = item as EmbedMedia;
    if (!isNonEmptyString(embed.url)) {
      errors.push(`${context} embeds[${index}].url が不正です`);
      return;
    }
    if (embed.type === "youtube") {
      if (!/youtube\.com|youtu\.be/.test(embed.url)) {
        errors.push(`${context} embeds[${index}] のURLがYouTubeではありません`);
      }
      return;
    }
    if (embed.type === "tiktok") {
      if (!/tiktok\.com/.test(embed.url)) {
        errors.push(`${context} embeds[${index}] のURLがTikTokではありません`);
      }
      return;
    }
    errors.push(`${context} embeds[${index}] のtypeが不正です`);
  });
};

const validateVideoUrls = (videoUrls: unknown, context: string) => {
  if (videoUrls === undefined) return;
  if (!Array.isArray(videoUrls)) {
    errors.push(`${context} videoUrls は配列である必要があります`);
    return;
  }
  videoUrls.forEach((url, index) => {
    if (!isNonEmptyString(url)) {
      errors.push(`${context} videoUrls[${index}] が不正です`);
      return;
    }
    const normalized = normalizeMedia(url.trim());
    if (normalized.kind === "other") {
      errors.push(`${context} videoUrls[${index}] が不正です`);
    }
  });
};

const validateEntry = (
  entry: BaseEntry,
  context: string,
  activeTagSet: Set<string> = tagSet,
  localSlugSet?: Set<string>
) => {
  const usedSlugSet = localSlugSet ?? slugSet;
  if (!isNonEmptyString(entry.id)) {
    errors.push(`${context} id が不正です`);
  }
  if (!isNonEmptyString(entry.slug)) {
    errors.push(`${context} slug が不正です`);
  } else if (!/^[a-z0-9-]+$/.test(entry.slug)) {
    errors.push(`${context} slug 形式が不正です`);
  } else if (usedSlugSet.has(entry.slug)) {
    errors.push(`${context} slug が重複しています: ${entry.slug}`);
  } else {
    usedSlugSet.add(entry.slug);
  }

  if (!isNonEmptyString(entry.title)) {
    errors.push(`${context} title が不正です`);
  }
  if (!isNonEmptyString(entry.summary)) {
    errors.push(`${context} summary が不正です`);
  }
  const hasBody = isNonEmptyString(entry.body);
  const hasContent = isNonEmptyString(entry.content);
  if (!hasBody && !hasContent) {
    errors.push(`${context} body も content も不正です`);
  }
  if (!Array.isArray(entry.tags) || entry.tags.length === 0) {
    errors.push(`${context} tags が不正です`);
  } else {
    entry.tags.forEach((tag) => {
      if (!activeTagSet.has(tag)) {
        errors.push(`${context} tags に未登録タグがあります: ${tag}`);
      }
    });
  }
  if (!isValidDate(entry.publishedAt)) {
    errors.push(`${context} publishedAt が不正です`);
  }
  if (entry.updatedAt !== undefined && !isValidDate(entry.updatedAt)) {
    errors.push(`${context} updatedAt が不正です`);
  }
  if (!isNonEmptyString(entry.status) || !["draft", "published"].includes(entry.status)) {
    errors.push(`${context} status が不正です`);
  }
  if (!isNonEmptyString(entry.category) || !["spots", "stories", "legends", "uma", "entities", "mysteries"].includes(entry.category)) {
    errors.push(`${context} category が不正です`);
  }

  validateCover(entry.coverImage, context);
  validateImages(entry.images, context);
  validateEmbeds(entry.embeds, context);
  validateVideoUrls(entry.videoUrls, context);
};

const EXISTENCE_RANKS = new Set(["S", "A", "B", "C", "D"]);
const EVIDENCE_RANKS = new Set(["A", "B", "C", "D", "E"]);

const validateUmaEntry = (entry: Record<string, unknown>, context: string, regionRequired = true) => {
  if (regionRequired && !isNonEmptyString(entry.region)) {
    errors.push(`${context} region が不正です`);
  }
  if (!isNonEmptyString(entry.existence_rank) || !EXISTENCE_RANKS.has(entry.existence_rank as string)) {
    errors.push(`${context} existence_rank が不正です（S/A/B/C/D）`);
  }
  if (!isNonEmptyString(entry.evidence_rank) || !EVIDENCE_RANKS.has(entry.evidence_rank as string)) {
    errors.push(`${context} evidence_rank が不正です（A/B/C/D/E）`);
  }
};

const CREDIBILITY_RANKS = new Set(["S", "A", "B", "C", "D"]);
const MYSTERY_ERAS = new Set([
  "ancient",
  "medieval",
  "earlyModern",
  "modern",
  "contemporary",
  "unknown",
]);
const MYSTERY_REGION_TYPES = new Set(["domestic", "overseas", "unknown"]);
const MYSTERY_WORLD_REGIONS = new Set([
  "asia",
  "europe",
  "northAmerica",
  "southAmerica",
  "africa",
  "oceania",
]);

const validateMysteryEntry = (entry: Record<string, unknown>, context: string) => {
  if (entry.credibility !== undefined) {
    if (!isNonEmptyString(entry.credibility) || !CREDIBILITY_RANKS.has(entry.credibility as string)) {
      errors.push(`${context} credibility が不正です（S/A/B/C/D）`);
    }
  }
  if (entry.era !== undefined) {
    if (!isNonEmptyString(entry.era) || !MYSTERY_ERAS.has(entry.era as string)) {
      errors.push(`${context} era が不正です`);
    }
  }
  if (entry.regionType !== undefined) {
    if (!isNonEmptyString(entry.regionType) || !MYSTERY_REGION_TYPES.has(entry.regionType as string)) {
      errors.push(`${context} regionType が不正です`);
    }
  }
  if (entry.worldRegion !== undefined) {
    if (!isNonEmptyString(entry.worldRegion) || !MYSTERY_WORLD_REGIONS.has(entry.worldRegion as string)) {
      errors.push(`${context} worldRegion が不正です`);
    }
  }
};

const validateDataset = (
  entries: BaseEntry[],
  name: string,
  category: string,
  localSlugSet?: Set<string>
) => {
  if (!Array.isArray(entries)) {
    errors.push(`[data:${name}] データ形式が不正です`);
    return;
  }

  const usedSlugSet = localSlugSet ?? slugSet;
  const activeTagSet =
    category === "uma" || category === "entities"
      ? umaTagSet
      : category === "mysteries"
        ? mysteryTagSet
        : tagSet;
  entries.forEach((entry, index) => {
    const context = `[data:${name} index=${index} slug=${(entry as BaseEntry).slug ?? ""}]`;
    if ((entry as BaseEntry).category !== category) {
      errors.push(`${context} category が ${category} ではありません`);
    }
    validateEntry(entry as BaseEntry, context, activeTagSet, usedSlugSet);
    if (category === "uma") {
      validateUmaEntry(entry as Record<string, unknown>, context);
    }
    if (category === "entities") {
      validateUmaEntry(entry as Record<string, unknown>, context, false);
    }
    if (category === "mysteries") {
      validateMysteryEntry(entry as Record<string, unknown>, context);
    }
  });
};

// 相談窓口の番号は src/data/hotlines.json だけに書く
const validateHotlines = () => {
  const root = process.cwd();
  const targets = [
    ...readdirSync(path.join(root, "articles")).map((slug) => path.join("articles", slug, "index.md")),
    ...["stories", "uma", "entities", "mysteries"].map((name) => path.join("src/data/json", `${name}.json`)),
  ];
  for (const file of targets) {
    let text: string;
    try {
      text = readFileSync(path.join(root, file), "utf8");
    } catch {
      continue;
    }
    for (const tel of hardcodedHotlines(text)) {
      errors.push(`${file}: 相談窓口の番号 ${tel} を直接書かず {{HOTLINES}} を使ってください`);
    }
  }
  for (const h of staleHotlines()) {
    console.warn(`警告: ${h.name} の確認日(${h.checkedAt})から${HOTLINE_STALE_DAYS}日を超えています。公式ページで確認してください`);
  }
};

// 公開中の記事だけを、原稿の書き方で調べる
const validateContent = (spots: BaseEntry[]) => {
  const published = (entries: unknown, category: string): AuditTarget[] =>
    (entries as (BaseEntry & { contentMd?: string; category: string })[])
      .filter((entry) => entry.status === "published")
      .map((entry) => ({
        key: `${category}/${entry.slug}`,
        title: entry.title,
        summary: entry.summary,
        body: [...new Set([entry.body, entry.content, entry.contentMd])].filter(Boolean).join("\n\n"),
        coverAlt: typeof entry.coverImage === "object" ? entry.coverImage.alt : undefined,
        // スポットの表紙は、外部の写真のときだけ作者名が入る
        coverCredit: entry.coverImage?.credit === "イメージ画像" ? undefined : entry.coverImage?.credit,
      }));
  const targets = [
    ...published(spots, "spots"),
    ...published(mysteriesData, "mysteries"),
    ...published(entitiesData, "entities"),
    ...published(storiesData, "legends"),
  ];
  const { blocking, expired, stale } = applyExclusions(targets.flatMap(auditContent), contentExclusions, todayInJapan());
  for (const issue of blocking) errors.push(`[${issue.id}] ${issue.message}`);
  // 期限切れは PR の確認(GitHub Actions)だけで止める。日付が変わっただけで本番の反映が止まるのを防ぐ
  for (const issue of expired) {
    const message = `[${issue.id}] 除外の期限が切れています。直すか、期限を見直してください: ${issue.message}`;
    if (process.env.GITHUB_ACTIONS) errors.push(message);
    else console.warn(`警告: ${message}`);
  }
  for (const rule of stale) console.warn(`警告: 使われていない除外です。content-audit-ignore.json から消してください: ${rule.id}`);
};

const run = async () => {
  const spotsData = await getSpotEntriesFromArticles();
  errors.push(...(await getSpotEvaluationIssues()));
  validateHotlines();
  validateContent(spotsData as BaseEntry[]);

  // spots・stories・mysteries は全体で slug 重複チェック（同一slugSet）
  validateDataset(spotsData as BaseEntry[], "spots", "spots");
  validateDataset(storiesData as BaseEntry[], "stories", "legends");
  validateDataset(mysteriesData as BaseEntry[], "mysteries", "mysteries");

  // uma・entities は移行期間中に同一 slug を持つため独立チェック
  const umaSlugSet = new Set<string>();
  const entitySlugSet = new Set<string>();
  validateDataset(umasData as BaseEntry[], "uma", "uma", umaSlugSet);
  validateDataset(entitiesData as BaseEntry[], "entities", "entities", entitySlugSet);

  if (errors.length > 0) {
    console.error("\nデータ検証エラー:");
    errors.forEach((error) => console.error(`- ${error}`));
    process.exit(1);
  }

  console.log("データ検証OK");
};

run().catch((error) => {
  console.error("\nデータ検証エラー:");
  console.error(`- ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
});
