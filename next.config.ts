import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // Vercel の変換の種類を抑える。既定から 2048 と 3840 だけを外した(新しい変換を増やさない組み合わせ)。
    deviceSizes: [640, 750, 828, 1080, 1200, 1920],
    // 外部画像を使う場合はここにドメインを追加してください
    remotePatterns: [
      { protocol: "https", hostname: "placehold.co" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com", pathname: "/dgl4jmgvo/**" },
    ],
  },
  async redirects() {
    return [
      // 本番の vercel.app は独自ドメインへ寄せる(Preview のホスト名は対象外)
      {
        source: "/:path*",
        has: [{ type: "host", value: "occult-site.vercel.app" }],
        destination: "https://occultpedia.jp/:path*",
        permanent: true,
      },
      // 重複していた常紋トンネルの記事を統合した(2026-12-29)
      {
        source: "/spots/jommon-tunnel",
        destination: "/spots/jomon-tunnel",
        permanent: true,
      },
      {
        source: "/uma",
        destination: "/entities",
        permanent: true,
      },
      {
        source: "/uma/:slug",
        destination: "/entities/:slug",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
