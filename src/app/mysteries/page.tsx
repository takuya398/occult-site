import ArticleIndex from "@/components/ArticleIndex";
import { pageMetadata } from "@/lib/seo";
import { listMysteries } from "@/lib/list-data";
import { loadMysteries } from "@/loaders";
import { Suspense } from "react";
import MysteriesClient from "./MysteriesClient";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  path: "/mysteries",
  title: "未解決事件・ミステリー一覧",
  description: "国内外の未解決事件や不可解な失踪、謎の文書や遺物など、ミステリーをまとめた一覧。事件の経緯と分かっている事実、今も議論されている仮説を整理して、記事ごとに紹介しています。",
});

export default function MysteriesPage() {
  const groups = [{ items: loadMysteries().map((a) => ({ href: `/mysteries/${a.slug}`, title: a.title })) }];
  return (
    <>
      <Suspense
        fallback={
          <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
            <div className="mx-auto w-full max-w-5xl px-6 py-12">
              <h1 className="mb-3 text-3xl font-semibold tracking-tight">怪事件・ミステリー一覧</h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">読み込み中...</p>
            </div>
          </div>
        }
      >
        <MysteriesClient mysteries={listMysteries()} />
      </Suspense>
      <ArticleIndex groups={groups} />
    </>
  );
}
