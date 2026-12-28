import Link from "next/link";

type Group = { label?: string; items: { href: string; title: string }[] };

/** 一覧ページ下部の全記事リンク。サーバーで出力し、HTMLから全記事へたどれるようにする */
export default function ArticleIndex({ groups }: { groups: Group[] }) {
  return (
    <div className="bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
      <section
        aria-labelledby="article-index"
        className="mx-auto w-full max-w-5xl border-t border-zinc-200 px-6 py-10 dark:border-zinc-800"
      >
        <h2 id="article-index" className="mb-6 text-lg font-semibold">
          全記事一覧
        </h2>
        <div className="space-y-6">
          {groups.map((group) => (
            <div key={group.label ?? "all"}>
              {group.label && (
                <h3 className="mb-2 text-sm font-semibold text-zinc-600 dark:text-zinc-400">{group.label}</h3>
              )}
              <ul className="grid gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
                {group.items.map((item) => (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      prefetch={false}
                      className="block py-1.5 text-sm text-zinc-700 underline-offset-2 hover:underline dark:text-zinc-300"
                    >
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
