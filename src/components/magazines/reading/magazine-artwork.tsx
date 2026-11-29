"use client";

import { useCallback, useState, type ReactNode } from "react";

/** A failed remote cover uses the publication's existing typeset artwork. */
export function MagazineArtwork({
  src,
  alt,
  className,
  fallback,
  priority,
}: {
  src: string;
  alt: string;
  className?: string;
  fallback?: ReactNode;
  priority?: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string>();
  // A completed SVG can have no intrinsic width. Decode distinguishes it from
  // an image that failed before the server-rendered markup hydrated.
  const checkImage = useCallback(
    (image: HTMLImageElement | null) => {
      if (!image?.complete || image.naturalWidth > 0) return;

      let active = true;
      void image.decode().catch(() => {
        if (active) setFailedSrc(src);
      });
      return () => {
        active = false;
      };
    },
    [src],
  );
  if (failedSrc === src) {
    return (
      <>
        {fallback}
        {alt && <span className="sr-only">{alt}</span>}
      </>
    );
  }
  return (
    <>
      {/* Editors can supply images from any host. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={checkImage}
        src={src}
        alt={alt}
        className={className}
        fetchPriority={priority ? "high" : undefined}
        onError={() => setFailedSrc(src)}
      />
    </>
  );
}
