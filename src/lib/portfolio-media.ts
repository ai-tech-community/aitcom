import { resolveArticleVideo, safeHttpUrl } from "@/lib/articles/video-embed";

export function portfolioVideo(raw: string) {
  const url = safeHttpUrl(raw);
  if (!url) return null;
  if (/\.(mp4|webm)$/i.test(url.pathname)) {
    return { kind: "video" as const, src: url.href, thumbnail: null };
  }
  const embedded = resolveArticleVideo(raw);
  return embedded?.kind === "embed"
    ? {
        kind: "embed" as const,
        src: embedded.embedSrc,
        thumbnail: embedded.thumbnailUrl,
      }
    : null;
}

export function projectMedia(piece: {
  images: string[];
  videos: string[];
  link: string | null;
}) {
  const videos = new Map<
    string,
    NonNullable<ReturnType<typeof portfolioVideo>>
  >();
  for (const raw of [...piece.videos, ...(piece.link ? [piece.link] : [])]) {
    const video = portfolioVideo(raw);
    if (video) videos.set(video.src, video);
  }
  return [
    ...piece.images.map((src) => ({
      kind: "image" as const,
      src,
      thumbnail: src,
    })),
    ...videos.values(),
  ];
}
export type ProjectMedia = ReturnType<typeof projectMedia>[number];
