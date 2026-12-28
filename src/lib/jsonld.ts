// JSON-LD を <script> に埋め込むための処理。
// "<" を残すと、投稿文などで script 要素を閉じられるため、必ずエスケープする。
export function serializeJsonLd(data: object): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function breadcrumbJsonLd(items: { label: string; href?: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.label,
      ...(item.href ? { item: `https://occultpedia.jp${item.href}` } : {}),
    })),
  };
}
