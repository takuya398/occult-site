import { toJstIso } from "@/lib/dates";
import { JsonLd } from "@/components/JsonLd";
import { DEFAULT_OG_IMAGE, summarize } from "@/lib/seo";
import { type Metadata } from "next";
import Image from "@/components/SiteImage";
import Link from "next/link";
import { notFound } from "next/navigation";
import { mysteries } from "@/loaders";
import ArticleHeader from "@/components/article/ArticleHeader";
import MarkdownContent from "@/components/article/MarkdownContent";
import SpotToc from "@/components/article/SpotToc";
import { Card } from "@/components/ui";
import EmbedMedia from "@/components/EmbedMedia";
import { slugify } from "@/lib/slugify";

function extractTocItems(contentMd: string): { text: string; id: string }[] {
  const items: { text: string; id: string }[] = [];
  for (const line of contentMd.split("\n")) {
    const match = line.match(/^##\s+(.+)$/);
    if (match) {
      const text = match[1].trim();
      items.push({ text, id: slugify(text) });
    }
  }
  return items;
}

export function generateStaticParams() {
  return mysteries.map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const mystery = mysteries.find((item) => item.slug === slug);

  if (!mystery) {
    return {
      title: "ページが見つかりません",
      description: "お探しのページは見つかりませんでした。",
    };
  }

  const description = summarize(mystery.summary);
  const ogImage = mystery.coverImage?.src
    ? [{ url: mystery.coverImage.src, width: 1200, height: 630, alt: mystery.title }]
    : [DEFAULT_OG_IMAGE];

  return {
    title: mystery.title,
    description,
    alternates: { canonical: `/mysteries/${slug}` },
    openGraph: {
      title: mystery.title,
      description,
      url: `https://occultpedia.jp/mysteries/${slug}`,
      type: "article",
      images: ogImage,
    },
    twitter: {
      card: "summary_large_image",
      title: mystery.title,
      description,
      images: [mystery.coverImage?.src ?? DEFAULT_OG_IMAGE.url],
    },
  };
}

type MysteryDetailPageProps = {
  params: Promise<{ slug: string }>;
};

export default async function MysteryDetailPage({
  params,
}: MysteryDetailPageProps) {
  const { slug } = await params;
  const mystery = mysteries.find((item) => item.slug === slug);

  if (!mystery) {
    notFound();
  }

  const metaBadges = [
    ...(mystery.eraDisplay ? [{ label: mystery.eraDisplay, tone: "neutral" as const }] : []),
    ...(mystery.placeDisplay
      ? [{ label: mystery.placeDisplay, tone: "neutral" as const }]
      : []),
    ...(mystery.credibility
      ? [
          {
            label: `信憑性 ${mystery.credibility}`,
            tone: "good" as const,
            title:
              "信憑性＝謎の堅牢度（通常の説明への耐性／未解明度）。S: あらゆる検証を退け解消されていない／A: 不可解な要素が複数記録で確認でき決定打がない／B: 不可解だが有力な通常説明も併存／C: 通常の説明でおおむね説明可能／D: 創作・誤伝の可能性が高い",
          },
        ]
      : []),
  ];

  const tocItems = mystery.contentMd ? extractTocItems(mystery.contentMd) : [];

  const sourceBody = mystery.source?.length ? (
    <ul className="space-y-2">
      {mystery.source.map((item) => (
        <li key={item.title}>
          {item.url ? (
            <a
              href={item.url}
              className="text-sm text-zinc-700 underline decoration-zinc-300 underline-offset-4 dark:text-zinc-300"
              target="_blank"
              rel="noreferrer"
            >
              {item.title}
            </a>
          ) : (
            <span className="text-sm text-zinc-600 dark:text-zinc-300">
              {item.title}
            </span>
          )}
        </li>
      ))}
    </ul>
  ) : (
    "準備中"
  );

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: mystery.title,
    description: summarize(mystery.summary, 160),
    image: [mystery.coverImage?.src ?? `https://occultpedia.jp${DEFAULT_OG_IMAGE.url}`],
    datePublished: toJstIso(mystery.publishedAt),
    dateModified: toJstIso(mystery.updatedAt ?? mystery.publishedAt),
    author: { "@type": "Organization", name: "オカルトペディア", url: "https://occultpedia.jp" },
    publisher: {
      "@type": "Organization",
      name: "オカルトペディア",
      url: "https://occultpedia.jp",
      logo: { "@type": "ImageObject", url: "https://occultpedia.jp/logo.png" },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": `https://occultpedia.jp/mysteries/${slug}` },
  };

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <JsonLd data={articleJsonLd} />
      <div className="mx-auto w-full max-w-5xl px-6 py-12">
        <div className="mb-6">
          <Link
            href="/mysteries"
            className="text-sm font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
          >
            ← 一覧へ戻る
          </Link>
        </div>

        <ArticleHeader
          categoryLabel="怪事件・ミステリー"
          title={mystery.title}
          summary={mystery.summary}
          publishedAt={mystery.publishedAt}
          updatedAt={mystery.updatedAt}
          metaBadges={metaBadges}
          tags={mystery.tags}
        />

        <div className="mt-6 grid gap-6">
          {mystery.coverImage && (
            <figure className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
              <Image
                src={mystery.coverImage.src}
                alt={mystery.coverImage.alt}
                width={mystery.coverImage.width ?? 1200}
                height={mystery.coverImage.height ?? 800}
                className="h-auto w-full object-cover"
                sizes="(max-width: 768px) 100vw, 960px"
                priority
              />
              {mystery.coverImage.credit && (
                <figcaption className="px-4 pb-3 pt-2 text-xs text-zinc-500 dark:text-zinc-400">
                  {mystery.coverImage.credit}
                </figcaption>
              )}
            </figure>
          )}
          {mystery.contentMd && tocItems.length >= 2 && (
            <SpotToc items={tocItems} />
          )}
          {mystery.contentMd ? (
            <div className="rounded-xl border border-zinc-200 bg-white px-6 py-4 dark:border-zinc-800 dark:bg-zinc-900/50">
              <MarkdownContent content={mystery.contentMd} />
            </div>
          ) : (
            <Card>
              <div className="space-y-3 text-sm text-zinc-700 dark:text-zinc-300">
                <p>{mystery.body}</p>
                <ul className="list-disc space-y-1 pl-5">
                  {mystery.eraDisplay && <li>時代・年代: {mystery.eraDisplay}</li>}
                  {mystery.placeDisplay && <li>場所: {mystery.placeDisplay}</li>}
                  <li>主なタグ: {mystery.tags.slice(0, 3).join(" / ")}</li>
                </ul>
              </div>
            </Card>
          )}
          {mystery.videoUrls && mystery.videoUrls.length > 0 && (
            <Card>
              <p className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                関連動画
              </p>
              <EmbedMedia url={mystery.videoUrls[0]} />
            </Card>
          )}
          <Card>
            <div className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
              <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                出典
              </p>
              {sourceBody}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
