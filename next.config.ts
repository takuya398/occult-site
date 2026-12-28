import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    turbopackUseSystemTlsCerts: true,
  },
  images: {
    // 外部画像を使う場合はここにドメインを追加してください
    remotePatterns: [
      { protocol: "https", hostname: "placehold.co" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "res.cloudinary.com" },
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
