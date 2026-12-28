import { serializeJsonLd } from "@/lib/jsonld";

// サーバーで描画する。JSON-LD の出力は必ずこの部品を使う。
export function JsonLd({ data }: { data: object }) {
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(data) }} />
  );
}
