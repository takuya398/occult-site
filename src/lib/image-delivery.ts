// 画像をどこで変換するかの設定(PR-E5-2)。
// "vercel": これまで通り next/image の変換 / "cloudinary": Cloudinary で変換 / "original": 変換しない
export type DeliveryMode = "vercel" | "cloudinary" | "original";

// キーは Cloudinary の最上位フォルダー名。戻すときは、Vercel の変換の残量を確認してから "vercel" にする。
export const DELIVERY: Record<string, DeliveryMode> = {
  legends: "cloudinary",
  spots: "cloudinary",
  mysteries: "cloudinary",
  uma: "cloudinary",
};

// 変換の種類を増やさないため、作る幅はこの中だけにする。
export const DEFAULT_WIDTHS = [160, 640, 1280];

const SOURCE =
  /^(https:\/\/res\.cloudinary\.com\/dgl4jmgvo\/image\/upload\/)f_auto,q_auto\/(([^/]+)\/.+)$/;

export function deliveryMode(src: string): DeliveryMode {
  const category = SOURCE.exec(src)?.[3];
  return (category && DELIVERY[category]) || "vercel";
}

export function cloudinaryUrl(src: string, width: number, widths = DEFAULT_WIDTHS): string {
  const match = SOURCE.exec(src);
  if (!match) return src;
  const w = widths.find((candidate) => candidate >= width) ?? widths[widths.length - 1];
  return `${match[1]}c_limit,f_auto,q_auto,w_${w}/${match[2]}`;
}
