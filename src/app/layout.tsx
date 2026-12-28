import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import Script from "next/script";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ThemeProvider from "@/components/ThemeProvider";

// フォントは src/fonts/ に置き、ビルド時に外部から取得しない
// (Fontsource の latin 可変フォント。ライセンスは同じ場所の OFL-*.txt)
// next/font の指定は定数にまとめられないため、各定義に直接書く

// 本文は globals.css で Arial を指定しているため、先読みしない
const geistSans = localFont({
  src: "../fonts/geist-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-geist-sans",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+20-7E, U+A0-AC, U+AE-FF, U+131, U+152-153, U+2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-309, U+323, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212",
    },
  ],
  preload: false,
});

const geistMono = localFont({
  src: "../fonts/geist-mono-latin-wght-normal.woff2",
  weight: "100 900",
  variable: "--font-geist-mono",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+20-7E, U+A0-AC, U+AE-FF, U+131, U+152-153, U+2BC, U+2C6, U+2DA, U+2DC, U+300-304, U+308-309, U+323, U+1EA0-1EA1, U+1EA4-1EAD, U+1EB8-1EB9, U+1EBE-1EC7, U+1ECC-1ECD, U+1ED0-1ED9, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2032-2033, U+2039-203A, U+2044, U+20AC, U+2122, U+2191, U+2193, U+2212",
    },
  ],
});

// 400 と 700 を分けて定義し、600 の指定は従来どおり 700 で表示する
const cinzel = localFont({
  src: [
    { path: "../fonts/cinzel-latin-wght-normal.woff2", weight: "400", style: "normal" },
    { path: "../fonts/cinzel-latin-wght-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-gothic",
  adjustFontFallback: "Times New Roman",
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+20-7E, U+A0-FF, U+131, U+152-153, U+2C6, U+2DA, U+2DC, U+300-301, U+303-304, U+308, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+2044, U+20AC, U+2122, U+2212, U+2215",
    },
  ],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://occultpedia.jp"),
  title: {
    default: "Occult Encyclopedia | オカルト図鑑",
    template: "%s | オカルト図鑑",
  },
  description: "心霊スポット・怪談・都市伝説・UMAを集めた禁断の図鑑",
  openGraph: {
    type: "website",
    locale: "ja_JP",
    url: "https://occultpedia.jp",
    siteName: "Occult Encyclopedia | オカルト図鑑",
    title: "Occult Encyclopedia | オカルト図鑑",
    description: "心霊スポット・怪談・都市伝説・UMAを集めた禁断の図鑑",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "Occult Encyclopedia" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Occult Encyclopedia | オカルト図鑑",
    description: "心霊スポット・怪談・都市伝説・UMAを集めた禁断の図鑑",
    images: ["/og-image.jpg"],
  },
  icons: {
    icon: "/icon.png",
    apple: "/apple-icon.png",
  },
  verification: {
    google: "FqmaP0dzaO3Ognty0-1hOKDGpfgF-5If6LKkNTt2KC8",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://occultpedia.jp/#website",
      name: "Occult Encyclopedia | オカルト図鑑",
      url: "https://occultpedia.jp",
      description: "心霊スポット・怪談・都市伝説・UMAを集めた禁断の図鑑",
      inLanguage: "ja",
      potentialAction: {
        "@type": "SearchAction",
        target: {
          "@type": "EntryPoint",
          urlTemplate: "https://occultpedia.jp/spots?q={search_term_string}",
        },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "ItemList",
      name: "カテゴリ一覧",
      itemListElement: [
        { "@type": "SiteLinksSearchBox", position: 1, url: "https://occultpedia.jp/spots", name: "心霊スポット" },
        { "@type": "SiteLinksSearchBox", position: 2, url: "https://occultpedia.jp/legends", name: "怪談・都市伝説" },
        { "@type": "SiteLinksSearchBox", position: 3, url: "https://occultpedia.jp/entities", name: "UMA・異形" },
        { "@type": "SiteLinksSearchBox", position: 4, url: "https://occultpedia.jp/mysteries", name: "怪事件・ミステリー" },
        { "@type": "SiteLinksSearchBox", position: 5, url: "https://occultpedia.jp/ranking", name: "ランキング" },
      ],
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja" suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Script
          src="https://www.googletagmanager.com/gtag/js?id=G-V3Q11XNP3L"
          strategy="afterInteractive"
        />
        <Script id="ga4-init" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', 'G-V3Q11XNP3L');
          `}
        </Script>
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${cinzel.variable} min-h-screen bg-zinc-50 text-zinc-900 antialiased dark:bg-[#07000a] dark:text-[#e8ddd0]`}
      >
        <ThemeProvider>
          <Suspense fallback={null}>
            <Header />
          </Suspense>
          <main className="pt-[145px] sm:pt-[61px]">{children}</main>
          <Footer />
        </ThemeProvider>
      </body>
    </html>
  );
}
