"use client";

import { useTranslations } from "next-intl";
import {
  resolveSpaceLabel,
  type LabelableSpace,
} from "@/server/communities/space-defaults";

export function useCommunitySpaceLabel(redesigned: boolean) {
  const profile = useTranslations("communities.profile");
  const rooms = useTranslations("communities.rooms");

  return (space: LabelableSpace) => {
    if (!redesigned) return resolveSpaceLabel(space, profile);
    if (space.kind === "room") return space.name ?? rooms("untitled");

    return resolveSpaceLabel(space, profile);
  };
}
