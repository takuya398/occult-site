import ArticleIndex from "@/components/ArticleIndex";
import { pageMetadata } from "@/lib/seo";
import { PREFECTURE_ORDER } from "@/constants/prefectures";
import { Suspense } from "react";
import SpotsClient from "./SpotsClient";
import { toSpotListItem } from "@/lib/spot-list";
import { getSpotEntriesFromArticles } from "@/lib/spot-articles";
import { getCommentCounts } from "@/lib/comments/getCommentCounts";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  path: "/spots",
  title: "全国の心霊スポット一覧",
  description: "全国の心霊スポットを都道府県・危険度・タグから探せる一覧。廃墟、トンネル、山や海辺など、各地に伝わる噂と現地の注意点、出典をまとめて紹介しています。訪問の前の確認にも使えます。",
});

export default async function SpotsPage() {
  const [spots, commentCounts] = await Promise.all([
    getSpotEntriesFromArticles(),
    getCommentCounts("spots"),
  ]);

  const links = (list: typeof spots) => list.map((s) => ({ href: `/spots/${s.slug}`, title: s.title }));
  const known = new Set<string>(PREFECTURE_ORDER);
  const groups = [
    ...PREFECTURE_ORDER.map((pref) => ({ label: pref as string, items: links(spots.filter((s) => s.pref === pref)) })),
    { label: "その他", items: links(spots.filter((s) => !known.has(s.pref ?? ""))) },
  ].filter((group) => group.items.length > 0);

  return (
    <>
      <Suspense
        fallback={
          <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
            <div className="mx-auto w-full max-w-5xl px-6 py-12">
              <h1 className="mb-3 text-3xl font-semibold tracking-tight">心霊スポット一覧</h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">読み込み中...</p>
            </div>
          </div>
        }
      >
        <SpotsClient initialSpots={spots.map(toSpotListItem)} commentCounts={commentCounts} />
      </Suspense>
      <ArticleIndex groups={groups} />
    </>
  );
}
