import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    // コメントやいいねの表示に使う /api は、描画のために塞がない
    rules: { userAgent: "*", allow: "/", disallow: ["/api/admin/", "/api/view"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
