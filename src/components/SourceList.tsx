import type { SourceItem } from "@/types";

export function SourceList({ items }: { items: SourceItem[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item, i) => {
        const meta = [item.category, item.checkedAt && `確認日 ${item.checkedAt}`].filter(Boolean);
        return (
          <li key={`${item.title}-${i}`} className="break-words">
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
              <span className="text-sm text-zinc-600 dark:text-zinc-300">{item.title}</span>
            )}
            {meta.length > 0 && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">{meta.join(" ・ ")}</p>
            )}
            {item.supports && (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">裏付け: {item.supports}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
