import Link from "next/link";
import ArticleImage from "@/components/ArticleImage";

type ArticleCard = {
  title: string;
  href: string;
  cover?: string;
  summary?: string;
};

type Props = {
  articles: ArticleCard[];
};

export default function RecentUpdates({ articles }: Props) {
  if (!articles.length) return null;
  const [first, ...rest] = articles;

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-semibold text-zinc-800 dark:text-zinc-200">
        最近の更新
      </h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {/* 最新の1件 — 大きく */}
        <Link
          href={first.href}
          className="group relative flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 hover:-translate-y-0.5 transition-transform"
        >
          <div className="relative aspect-video w-full overflow-hidden bg-zinc-200 dark:bg-zinc-800">
            {first.cover ? (
              <ArticleImage
                src={first.cover}
                alt={first.title}
                sizes="(max-width: 1024px) 100vw, 50vw"
                fallbackClassName="flex h-full w-full items-center justify-center text-4xl opacity-20 select-none"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-4xl opacity-20 select-none">
                👻
              </div>
            )}
          </div>
          <div className="p-4">
            <h3 className="font-bold text-zinc-900 dark:text-zinc-100 line-clamp-2">
              {first.title}
            </h3>
            {first.summary && (
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                {first.summary}
              </p>
            )}
          </div>
        </Link>

        {/* 続く4件 */}
        <div className="grid grid-cols-2 gap-3">
          {rest.slice(0, 4).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="group relative flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 hover:-translate-y-0.5 transition-transform"
            >
              <div className="relative aspect-video w-full overflow-hidden bg-zinc-200 dark:bg-zinc-800">
                {item.cover ? (
                  <ArticleImage
                    src={item.cover}
                    alt={item.title}
                    sizes="(max-width: 640px) 50vw, 25vw"
                    fallbackClassName="flex h-full w-full items-center justify-center text-2xl opacity-20 select-none"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-2xl opacity-20 select-none">
                    👻
                  </div>
                )}
              </div>
              <div className="p-3">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 line-clamp-2 leading-snug">
                  {item.title}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
