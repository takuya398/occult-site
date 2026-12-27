import "server-only";
import { loadEntities, loadLegends } from "@/loaders";
import { getSpotEntriesFromArticles } from "@/lib/spot-articles";

export const COMMENT_ARTICLE_TYPES = ["spots", "legends", "entities"] as const;
export type CommentArticleType = (typeof COMMENT_ARTICLE_TYPES)[number];

export function isCommentArticleType(value: unknown): value is CommentArticleType {
  return COMMENT_ARTICLE_TYPES.includes(value as CommentArticleType);
}

/** コメント・いいねの対象記事が公開されているか */
export async function articleExists(type: CommentArticleType, slug: string): Promise<boolean> {
  const list =
    type === "spots"
      ? await getSpotEntriesFromArticles()
      : type === "legends"
        ? loadLegends()
        : loadEntities();
  return list.some((item) => item.slug === slug);
}
