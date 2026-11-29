"use client";

import { useCallback } from "react";
import {
  AsciiScene,
  type AsciiSceneLayer,
} from "@/components/ascii/ascii-scene";
import {
  COMMUNITY_STILL_TICK,
  communityHouseFrame,
  type CommunityLayer,
} from "@/components/ascii/community-house-scene";
import { cn } from "@/lib/utils";

const LAYERS: readonly AsciiSceneLayer<CommunityLayer>[] = [
  { name: "far", className: "text-muted-foreground/40" },
  { name: "scenery", className: "text-muted-foreground/70" },
  {
    name: "people",
    className:
      "text-foreground/85 transition-colors group-hover:text-foreground",
  },
];

/** The house is keyed to the community. A withheld count draws no people. */
export function CommunityCardCover({
  slug,
  memberCount,
  className,
}: {
  slug: string;
  memberCount: number | null;
  className?: string;
}) {
  const frame = useCallback(
    (tick: number, cols: number, rows: number) =>
      communityHouseFrame(slug, memberCount ?? 0, cols, rows, tick),
    [slug, memberCount],
  );
  return (
    <AsciiScene
      layers={LAYERS}
      frame={frame}
      frameMs={160}
      staticTick={COMMUNITY_STILL_TICK}
      minRows={4}
      data-testid={`community-art-${slug}`}
      className={cn(
        "border-border bg-muted/30 h-16 shrink-0 border-b font-mono text-[10px] leading-3 sm:h-24",
        className,
      )}
    />
  );
}
