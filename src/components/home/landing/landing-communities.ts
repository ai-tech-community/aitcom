import { getInitials } from "@/lib/avatar";
import type { FeaturedCommunityCard } from "@/server/communities/featured";

export function isDraftCommunity(community: FeaturedCommunityCard) {
  return /^drafts?\b/i.test(community.name.trim());
}

function richness(community: FeaturedCommunityCard) {
  return (
    Number(Boolean(community.logoUrl)) +
    Number(Boolean(community.description?.trim()))
  );
}

/** Rank only the cards the homepage already exposes to this viewer. */
export function landingCommunities(rows: readonly FeaturedCommunityCard[]) {
  const ranked = [...rows].sort(
    (a, b) =>
      Number(isDraftCommunity(a)) - Number(isDraftCommunity(b)) ||
      richness(b) - richness(a) ||
      (b.memberCount ?? -1) - (a.memberCount ?? -1),
  );

  const names = new Set<string>();
  const logos = new Set<string>();
  const marks = new Set<string>();
  return ranked.map((community) => {
    const name = community.name.trim().replace(/\s+/g, " ").toLowerCase();
    const distinct =
      !names.has(name) && !(community.logoUrl && logos.has(community.logoUrl));
    names.add(name);
    if (community.logoUrl) logos.add(community.logoUrl);

    const base = getInitials(community.name) || "–";
    const letters = community.name.toUpperCase().match(/[\p{L}\p{N}]/gu) ?? [];
    const candidates = [
      base,
      ...letters.slice(1).map((letter) => `${base[0]}${letter}`),
    ];
    const initials =
      candidates.find((candidate) => !marks.has(candidate)) ??
      `${base}·${marks.size + 1}`;
    marks.add(initials);
    return { community, initials, distinct };
  });
}

export type LandingCommunity = ReturnType<typeof landingCommunities>[number];
