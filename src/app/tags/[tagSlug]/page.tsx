import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { listEntities } from "@/lib/list-data";
import { entities } from "@/loaders";
import { isIndexableTag, pageMetadata, summarize } from "@/lib/seo";
import { TAG_SLUG_MAP, TAG_SLUG_REVERSE } from "@/data/uma-tag-slugs";
import TagDetailClient from "./TagDetailClient";

export function generateStaticParams() {
  return Object.values(TAG_SLUG_MAP).map((slug) => ({ tagSlug: slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ tagSlug: string }>;
}): Promise<Metadata> {
  const { tagSlug } = await params;
  const tagName = TAG_SLUG_REVERSE[tagSlug];
  if (!tagName) return {};
  const matched = entities.filter((u) => u.tags.includes(tagName));
  const names = matched.slice(0, 3).map((u) => u.title).join("、");
  return {
    ...pageMetadata({
      path: `/tags/${tagSlug}`,
      title: `${tagName}のUMA一覧`,
      description: summarize(
        `「${tagName}」のタグが付いたUMA・未確認生物${matched.length}体の一覧ページです。${names ? `${names}などを、` : ""}実在度・証拠強度・危険度を手がかりに比べられます。`,
      ),
    }),
    robots: isIndexableTag(matched.length) ? undefined : { index: false, follow: true },
  };
}

export default async function TagDetailPage({
  params,
}: {
  params: Promise<{ tagSlug: string }>;
}) {
  const { tagSlug } = await params;
  const tagName = TAG_SLUG_REVERSE[tagSlug];

  if (!tagName) {
    notFound();
  }

  return <TagDetailClient
    entities={listEntities()}
    tagName={tagName} tagSlug={tagSlug} />;
}
