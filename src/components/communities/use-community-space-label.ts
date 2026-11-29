"use client";

import { useTranslations } from "next-intl";
import {
  resolveSpaceLabel,
  type LabelableSpace,
} from "@/server/communities/space-defaults";

export function useCommunitySpaceLabel(redesigned: boolean) {
  const profile = useTranslations("communities.profile");
  const courses = useTranslations("redesign.classroom");
  const rooms = useTranslations("communities.rooms");

  return (space: LabelableSpace) => {
    if (!redesigned) return resolveSpaceLabel(space, profile);
    if (space.kind === "room") return space.name ?? rooms("untitled");

    // Earlier classroom surfaces also stored the singular English label.
    const record =
      space.builtinSurface === "classroom" &&
      space.name?.trim().toLowerCase() === "course"
        ? { ...space, name: null }
        : space;
    return resolveSpaceLabel(record, (surface) =>
      surface === "classroom" ? courses("courses") : profile(surface),
    );
  };
}
