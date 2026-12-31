/** 本文に書かれた {{MAP}} と {{VIDEO}} の位置で本文を分ける。順番は問わない。2つ目以降は表示しない。 */
export type ArticlePart = { type: "text"; text: string } | { type: "map" } | { type: "video" };

export function splitArticleTokens(content: string): ArticlePart[] {
  const used = new Set<string>();
  return content.split(/(\{\{(?:MAP|VIDEO)\}\})/).flatMap((text): ArticlePart[] => {
    const token = text.match(/^\{\{(MAP|VIDEO)\}\}$/)?.[1];
    if (!token) return text.trim() ? [{ type: "text", text }] : [];
    if (used.has(token)) return [];
    used.add(token);
    return [{ type: token === "MAP" ? "map" : "video" }];
  });
}
