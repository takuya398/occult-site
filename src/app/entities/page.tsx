import ArticleIndex from "@/components/ArticleIndex";
import { pageMetadata } from "@/lib/seo";
import { listEntities } from "@/lib/list-data";
import { loadEntities } from "@/loaders";
import { Suspense } from "react";
import EntitiesClient from "./EntitiesClient";
import { getCommentCounts } from "@/lib/comments/getCommentCounts";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  path: "/entities",
  title: "UMA・未確認生物一覧",
  description: "日本と世界のUMA・未確認生物・異形をまとめた一覧。目撃談や伝承の内容、正体をめぐる説を紹介し、実在度・証拠強度・危険度の独自スコアとタグを手がかりに比べながら探せます。",
});

export default async function EntitiesPage() {
  const commentCounts = await getCommentCounts("entities");
  const groups = [{ items: loadEntities().map((a) => ({ href: `/entities/${a.slug}`, title: a.title })) }];
  return (
    <>
      <Suspense
        fallback={
          <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
            <div className="mx-auto w-full max-w-5xl px-6 py-12">
              <h1 className="mb-3 text-3xl font-semibold tracking-tight">未確認生物・異形（UMA）一覧</h1>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">読み込み中...</p>
            </div>
          </div>
        }
      >
        <EntitiesClient entities={listEntities()} commentCounts={commentCounts} />
      </Suspense>
      <ArticleIndex groups={groups} />
    </>
  );
}
