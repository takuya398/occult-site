"use client";

import Image, { type ImageProps } from "next/image";
import { cloudinaryUrl, deliveryMode } from "@/lib/image-delivery";

type Props = ImageProps & { widths?: number[] };

export default function SiteImage({ widths, alt, ...props }: Props) {
  const src = typeof props.src === "string" ? props.src : "";
  const mode = deliveryMode(src);

  if (mode === "cloudinary") {
    return (
      <Image {...props} alt={alt} loader={({ width }) => cloudinaryUrl(src, width, widths)} />
    );
  }
  return <Image {...props} alt={alt} unoptimized={mode === "original" || props.unoptimized} />;
}
