import { formatDateJst } from "@/lib/dates";
import { Badge, TagChip } from "@/components/ui";

export type MetaBadge = {
  label: string;
  tone?: "neutral" | "good" | "warn";
  title?: string;
};

type ArticleHeaderProps = {
  categoryLabel: string;
  title: string;
  ruby?: string;
  summary: string;
  publishedAt: string;
  updatedAt?: string;
  metaBadges?: MetaBadge[];
  tags: string[];
};

export default function ArticleHeader({
  categoryLabel,
  title,
  ruby,
  summary,
  publishedAt,
  updatedAt,
  metaBadges = [],
  tags,
}: ArticleHeaderProps) {
  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400">
        <TagChip>{categoryLabel}</TagChip>
        <span>公開日: {formatDateJst(publishedAt)}</span>
        {updatedAt && <span>更新日: {formatDateJst(updatedAt)}</span>}
      </div>
      <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
        {ruby ? <ruby>{title}<rt className="text-sm font-normal tracking-widest">{ruby}</rt></ruby> : title}
      </h1>
      <p className="max-w-3xl line-clamp-4 overflow-hidden break-words text-base leading-7 text-zinc-600 dark:text-zinc-300 sm:text-lg">
        {summary}
      </p>
      {metaBadges.length > 0 && (
        <div className="flex flex-wrap gap-2 text-xs">
          {metaBadges.map((badge) => (
            <span key={`${badge.label}-${badge.tone ?? "neutral"}`} title={badge.title}>
              <Badge
                tone={badge.tone === "good" ? "emerald" : badge.tone === "warn" ? "rose" : "neutral"}
              >
                {badge.label}
              </Badge>
            </span>
          ))}
        </div>
      )}
      {tags.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {tags.map((tag) => (
            <TagChip key={tag}>{tag}</TagChip>
          ))}
        </div>
      )}
    </header>
  );
}
