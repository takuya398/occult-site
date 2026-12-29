import ArticleIndex from "@/components/ArticleIndex";
import { pageMetadata } from "@/lib/seo";
import { listLegends } from "@/lib/list-data";
import { loadLegends } from "@/loaders";
import { Suspense } from "react";
import LegendsClient from "./LegendsClient";
import { getCommentCounts } from "@/lib/comments/getCommentCounts";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  path: "/legends",
  title: "怪談・都市伝説一覧",
  description: "口裂け女や学校の怪談からネット発の話まで、怪談・都市伝説をまとめた一覧。あらすじや語り継がれてきた背景、広まった経緯、考えられる解釈を記事ごとに読み比べることができます。",
});

export default async function LegendsPage() {
  const commentCounts = await getCommentCounts("legends");
  const groups = [{ items: loadLegends().map((a) => ({ href: `/legends/${a.slug}`, title: a.title })) }];
  return (
    <>
      <Suspense
        fallback={
          <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
            <div className="mx-auto w-full max-w-5xl px-6 py-12">
              <h1 className="mb-3 text-3xl font-semibold tracking-tight">怪談・都市伝説一覧</h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">読み込み中...</p>
            </div>
          </div>
        }
      >
        <LegendsClient legends={listLegends()} commentCounts={commentCounts} />
      </Suspense>
      <ArticleIndex groups={groups} />
    </>
  );
}
