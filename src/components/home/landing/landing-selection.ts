import type { EventRowInput } from "@/components/events/rows/event-rows";
import { issuePath } from "@/lib/magazines/paths";
import type { FeaturedCommunityCard } from "@/server/communities/featured";
import type { MagazineCard } from "@/server/magazines/reading";
import type { HomeNewsItem } from "@/server/news/home";
import { isDraftCommunity, landingCommunities } from "./landing-communities";

type LandingSelectionInput = {
  featuredCommunities: readonly FeaturedCommunityCard[];
  upcomingEvents: readonly EventRowInput[];
  recentEvents: readonly EventRowInput[];
  latestNews: readonly HomeNewsItem[];
  magazines: readonly MagazineCard[];
};

const GALLERY_SIZE = 3;
const CLOSING_SIZE = 3;
const CLOSING_MIN_MEMBERS = 50;

function takeUnique<T>(
  items: readonly T[],
  keys: (item: T) => readonly (string | undefined)[],
) {
  const seen = new Set<string>();
  return items.filter((item) => {
    const itemKeys = keys(item).filter((key) => key !== undefined);
    const first = itemKeys.every((key) => !seen.has(key));
    for (const key of itemKeys) seen.add(key);
    return first;
  });
}

function eventKeys(event: EventRowInput) {
  const slug = event.slug?.trim();
  const destination =
    event.link === undefined && slug ? `/events/${slug}` : event.link?.href;
  return [`id:${event.id}`, destination];
}

/** Assign the already visible content once, in display priority order. */
export function selectLandingContent({
  featuredCommunities,
  upcomingEvents,
  recentEvents,
  latestNews,
  magazines,
}: LandingSelectionInput) {
  const communities = landingCommunities(
    takeUnique(featuredCommunities, ({ id, slug }) => [`id:${id}`, slug]),
  );
  const distinct = communities.filter((item) => item.distinct);
  const named = distinct.filter(
    ({ community }) => !isDraftCommunity(community),
  );
  const [featured, ...communityCandidates] = named.length ? named : distinct;
  const upcoming = takeUnique(upcomingEvents, eventKeys);
  const issues = takeUnique(magazines, ({ latest }) => [
    `id:${latest.id}`,
    issuePath(latest.magazine, latest),
  ]);
  const headlines = takeUnique(latestNews, ({ kind, id, href }) => [
    `id:${kind}:${id}`,
    href,
  ]);

  // Preserve room for the product preview and gallery in the homepage read model.
  const shortcutCount = Math.min(
    4,
    Math.max(0, communityCandidates.length - 1 - GALLERY_SIZE),
  );
  const shortcuts = communityCandidates.slice(0, shortcutCount);
  const product = communityCandidates[shortcutCount];
  const [heroEvent, ...afterHeroEvents] = upcoming;
  // Promote a community host to the program lead without reordering its timetable.
  const eventLead =
    afterHeroEvents.find((event) => event.host?.trim()) ?? afterHeroEvents[0];
  const eventProgram = eventLead
    ? [eventLead, ...afterHeroEvents.filter((event) => event !== eventLead)]
    : [];
  const heroNews =
    headlines.find((item) => item.kind === "news") ?? headlines[0];
  const afterHeroNews = headlines.filter((item) => item !== heroNews);

  const galleryStart = shortcutCount + 1;
  const gallery = communityCandidates.slice(
    galleryStart,
    galleryStart + GALLERY_SIZE,
  );
  const lead = afterHeroNews.find((item) => item.kind === "story");
  const news = lead
    ? [lead, ...afterHeroNews.filter((item) => item !== lead)].slice(0, 4)
    : afterHeroNews.slice(0, 4);
  // Upcoming rows win over recent rows even if the hero claimed them.
  const recent = takeUnique(
    [...upcomingEvents, ...recentEvents],
    eventKeys,
  ).slice(upcoming.length);

  const closingCandidates = communityCandidates
    .slice(galleryStart + GALLERY_SIZE)
    .filter(
      ({ community }) => (community.memberCount ?? 0) >= CLOSING_MIN_MEMBERS,
    )
    .slice(0, CLOSING_SIZE);
  const closing =
    closingCandidates.length === CLOSING_SIZE ? closingCandidates : [];
  const placed = new Set([
    featured,
    ...shortcuts,
    product,
    ...gallery,
    ...closing,
  ]);

  return {
    hero: {
      featured,
      shortcuts,
      overflow: communities.filter((item) => !placed.has(item)),
      event: heroEvent,
      news: heroNews,
    },
    product,
    sections: {
      communities: gallery,
      upcoming: eventProgram,
      recent,
      magazines: issues.slice(0, 4),
      news,
    },
    closing,
  };
}
