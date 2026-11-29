import { describe, expect, it } from "vitest";
import type { EventRowInput } from "@/components/events/rows/event-rows";
import type { FeaturedCommunityCard } from "@/server/communities/featured";
import type { MagazineCard } from "@/server/magazines/reading";
import type { HomeNewsItem } from "@/server/news/home";
import { selectLandingContent } from "./landing-selection";

const empty = {
  featuredCommunities: [],
  upcomingEvents: [],
  recentEvents: [],
  latestNews: [],
  magazines: [],
};

function community(n: number, memberCount: number | null = 50) {
  return {
    id: String(n),
    slug: `community-${n}`,
    name: `Community ${n}`,
    description: null,
    logoUrl: null,
    memberCount,
    isListedInDirectory: true,
  } satisfies FeaturedCommunityCard;
}

function event(n: number): EventRowInput {
  return {
    id: n,
    slug: `event-${n}`,
    title: `Event ${n}`,
    type: "workshop",
    date: "2026-12-12",
  };
}

function headline(
  n: number,
  kind: HomeNewsItem["kind"] = "news",
): HomeNewsItem {
  return {
    id: String(n),
    kind,
    title: `Headline ${n}`,
    summary: "",
    href: `/news/${n}`,
    source: null,
    date: "2026-11-29",
    englishFallback: false,
  };
}

function magazine(n: number, publisher = community(n)): MagazineCard {
  const publication = {
    id: n,
    slug: `journal-${n}`,
    name: `Journal ${n}`,
    logoUrl: null,
  };
  return {
    ...publication,
    description: null,
    topics: [],
    staffHidden: false,
    community: publisher,
    latest: {
      magazine: publication,
      community: publisher,
      id: n,
      slug: "first-edition",
      title: "First edition",
      number: 1,
      coverImageUrl: null,
      publishedAt: "2026-11-29",
      status: "published",
      visibility: "public",
      effectiveVisibility: "public",
      outsiderReach: "full",
    },
  };
}

describe("selectLandingContent", () => {
  it("reserves three gallery covers and gives duplicate identities one destination", () => {
    const primary = community(1);
    const rows = [primary, ...[2, 3, 4, 5, 6].map((n) => community(n))];
    const result = selectLandingContent({
      ...empty,
      featuredCommunities: Object.freeze([
        ...rows,
        { ...primary },
        {
          ...community(7),
          name: "Drafts 3",
        },
      ]),
    });

    expect(result.hero.featured?.community).toEqual(primary);
    expect(result.hero.shortcuts.map(({ community }) => community.id)).toEqual([
      "2",
    ]);
    expect(result.product?.community.id).toBe("3");
    expect(
      result.sections.communities.map(({ community }) => community.id),
    ).toEqual(["4", "5", "6"]);
    expect(result.hero.overflow.map(({ community }) => community.id)).toEqual([
      "7",
    ]);
    expect(result.closing).toEqual([]);
  });

  it("keeps the exact earliest event in the hero and the remaining unique events in the program", () => {
    const first = event(1);
    const section = event(2);
    const third = event(3);
    const past = event(4);
    const result = selectLandingContent({
      ...empty,
      featuredCommunities: [community(1)],
      upcomingEvents: [first, section, third, { ...section, id: 22 }],
      recentEvents: [
        first,
        { ...section, id: 24 },
        { ...third, slug: "same-id" },
        past,
        past,
      ],
    });

    expect(result.hero.event).toBe(first);
    expect(result.sections.upcoming).toEqual([section, third]);
    expect(result.sections.recent).toEqual([past]);
  });

  it("promotes the first hosted program event and keeps the timetable in its original order", () => {
    const first = event(1);
    const listing = {
      ...event(2),
      host: " ",
      link: { kind: "external", href: "https://example.test/event" },
    } as const;
    const hosted = { ...event(3), host: "Workbench Notes" };
    const otherListing = event(4);
    const otherHosted = { ...event(5), host: "Repair Club" };
    const result = selectLandingContent({
      ...empty,
      upcomingEvents: Object.freeze([
        first,
        listing,
        hosted,
        otherListing,
        otherHosted,
      ]),
      recentEvents: [hosted],
    });

    expect(result.hero.event).toBe(first);
    expect(result.sections.upcoming).toEqual([
      hosted,
      listing,
      otherListing,
      otherHosted,
    ]);
    expect(result.sections.recent).toEqual([]);
  });

  it("keeps unique issues on the shelf and a story in the news lead", () => {
    const dispatch = headline(1);
    const story = headline(2, "story");
    const other = headline(3);
    const journal = magazine(1);
    const shelf = magazine(2);
    const result = selectLandingContent({
      ...empty,
      featuredCommunities: [community(1)],
      latestNews: [dispatch, { ...dispatch, id: "duplicate" }, other, story],
      magazines: [shelf, journal, { ...journal, id: 4 }],
    });

    expect(result.hero.news).toBe(dispatch);
    expect(result.sections.news).toEqual([story, other]);
    expect(result.sections.magazines).toEqual([shelf, journal]);
  });

  it("keeps an unused headline in the news list when there is no magazine", () => {
    const first = headline(1);
    const second = headline(2);
    const result = selectLandingContent({
      ...empty,
      latestNews: [first, second],
      upcomingEvents: [event(1)],
    });
    expect(result.hero.news).toBe(first);
    expect(result.product).toBeUndefined();
    expect(result.sections.upcoming).toEqual([]);
    expect(result.sections.news).toEqual([second]);
  });

  it("only uses a complete closing triplet with visible counts of 50 or more", () => {
    const featuredCommunities = Array.from({ length: 12 }, (_, n) =>
      community(n + 1),
    );
    const result = selectLandingContent({ ...empty, featuredCommunities });
    expect(result.closing.map(({ community }) => community.id)).toEqual([
      "10",
      "11",
      "12",
    ]);
    expect(result.hero.overflow).toEqual([]);

    for (const count of [49, null]) {
      const smaller = selectLandingContent({
        ...empty,
        featuredCommunities: [
          ...featuredCommunities.slice(0, 11),
          community(12, count),
        ],
      });
      expect(smaller.closing).toEqual([]);
      expect(
        smaller.hero.overflow.map(({ community }) => community.id),
      ).toEqual(["10", "11", "12"]);
    }
  });
});
