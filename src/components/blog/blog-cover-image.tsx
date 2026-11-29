import Image, { type ImageProps } from "next/image";

import { imageRemotePatterns } from "@/lib/image-remote-patterns";
import { cn } from "@/lib/utils";

function canOptimize(src: string) {
  if (src.startsWith("/") && !src.startsWith("//")) return true;
  try {
    const url = new URL(src);
    return imageRemotePatterns.some(
      ({ hostname, protocol }) =>
        url.hostname === hostname && url.protocol === `${protocol}:`,
    );
  } catch {
    return false;
  }
}

/** Existing articles may store cover URLs from outside the optimizer's allowlist. */
export function BlogCoverImage({
  src,
  alt,
  fill,
  width,
  height,
  sizes,
  priority,
  className,
}: Pick<
  ImageProps,
  "alt" | "fill" | "width" | "height" | "sizes" | "priority" | "className"
> & { src: string }) {
  if (canOptimize(src)) {
    return (
      <Image
        src={src}
        alt={alt}
        fill={fill}
        width={width}
        height={height}
        sizes={sizes}
        priority={priority}
        className={className}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element -- keep saved external covers without broadening optimizer access
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      className={cn(fill && "absolute inset-0 size-full", className)}
      decoding="async"
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
    />
  );
}
