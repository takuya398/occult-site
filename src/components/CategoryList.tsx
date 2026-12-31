import Link from "next/link";
import { PREFECTURE_ORDER } from "@/constants/prefectures";
import { getSpotEntriesFromArticles } from "@/lib/spot-articles";

const shortName = (pref: string) => (pref === "北海道" ? pref : pref.replace(/[都府県]$/, ""));

export default async function CategoryList() {
  const spots = await getSpotEntriesFromArticles();
  const withArticles = new Set(spots.map((spot) => spot.pref));

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-semibold text-zinc-800 dark:text-zinc-200">
        都道府県で探す
      </h2>
      <div className="flex flex-wrap gap-2">
        {PREFECTURE_ORDER.filter((pref) => withArticles.has(pref)).map((pref) => (
          <Link
            key={pref}
            href={`/prefectures/${encodeURIComponent(pref)}`}
            prefetch={false}
            className="rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 transition-colors hover:border-red-700/50 hover:bg-red-50 hover:text-red-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-red-700/50 dark:hover:bg-red-950/30 dark:hover:text-red-300"
          >
            {shortName(pref)}
          </Link>
        ))}
      </div>
    </div>
  );
}
