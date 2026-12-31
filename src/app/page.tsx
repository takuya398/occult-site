import { HOME_TITLE, pageMetadata } from "@/lib/seo";
import Hero from "@/components/Hero";
import NoticeBoard from "@/components/NoticeBoard";
import RecentUpdates from "@/components/RecentUpdates";
import FeatureList from "@/components/FeatureList";
import ArticleGridWithFilter from "@/components/ArticleGridWithFilter";
import CategoryList from "@/components/CategoryList";
import PopularTags from "@/components/PopularTags";
import SidebarRankingWidget from "@/components/SidebarRankingWidget";
import { getAllLatest, getLatestGrouped, getDailyHeroArticle, getDailyPicks } from "@/lib/server-loaders";
import { getRankingItems } from "@/lib/ranking/getRankingItems";
import type { Metadata } from "next";

export const metadata: Metadata = pageMetadata({
  path: "/",
  title: HOME_TITLE,
  absolute: true,
  description: "心霊スポット、怪談・都市伝説、UMA、未解決事件を集めたオカルト情報サイト。各地の噂や伝承、事件の経緯を記事ごとに整理し、都道府県やタグから気になる話を探して読み比べることができます。",
});

export const revalidate = 86400;

export default async function Home() {
  // 同じ記事が続けて並ばないように、上の枠で使った記事を下の枠から外す
  const heroArticle = await getDailyHeroArticle();
  const recentArticles = (await getAllLatest(6)).filter((x) => x.href !== heroArticle.href).slice(0, 5);
  const shown = [heroArticle.href, ...recentArticles.map((x) => x.href)];
  const picks = await getDailyPicks(shown);
  // 重なりをなくした分、読み込む画像が増えないように「すべて」は8件にする
  const grouped = await getLatestGrouped(12, [...shown, ...picks.map((x) => x.href)], 8);

  const [weeklyRanking, monthlyRanking, yearlyRanking] = await Promise.all([
    getRankingItems("weekly", "all", 10).catch(() => []),
    getRankingItems("monthly", "all", 10).catch(() => []),
    getRankingItems("yearly", "all", 10).catch(() => []),
  ]);

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#07000a] dark:text-[#e8ddd0] dark:[background-image:radial-gradient(ellipse_at_50%_0%,rgba(74,14,107,0.18)_0%,transparent_55%)]">
      <div className="mx-auto w-full max-w-6xl px-4 py-14 sm:px-6">
        <div className="flex flex-col items-start gap-10 lg:flex-row">

          {/* メインコンテンツ */}
          <div className="flex min-w-0 flex-1 flex-col gap-12">
            {/* 1. ヒーロー */}
            <Hero article={heroArticle}>
              <NoticeBoard />
            </Hero>

            {/* 2. 最近の更新 */}
            <section>
              <RecentUpdates articles={recentArticles} />
            </section>

            {/* 3. ピックアップ */}
            <section>
              <FeatureList articles={picks} />
            </section>

            {/* 4. カテゴリー別の新着・更新 */}
            <section>
              <ArticleGridWithFilter grouped={grouped} />
            </section>

            {/* 5. 都道府県カテゴリ */}
            <section>
              <CategoryList />
            </section>

            {/* 6. 人気タグ */}
            <section>
              <PopularTags />
            </section>

            <footer className="text-xs italic text-zinc-500 dark:text-zinc-600">
              「汝、深淵を覗く者よ──くれぐれも安全第一で。」
            </footer>
          </div>

          {/* サイドバー：PC右固定、スマホはメイン下部 */}
          <aside className="w-full lg:sticky lg:top-[118px] xl:top-[76px] lg:w-72 xl:w-80">
            <SidebarRankingWidget
              weekly={weeklyRanking}
              monthly={monthlyRanking}
              yearly={yearlyRanking}
            />
          </aside>

        </div>
      </div>
    </div>
  );
}
