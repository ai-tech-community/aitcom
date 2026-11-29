import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { EventRowInput } from "@/components/events/rows/event-rows";
import { ShellMain } from "@/components/page-main";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { HomeMagazineShelf } from "../home-magazines";
import type { HomeStatCounts } from "../home-stats";
import type { HomeSectionsProps } from "../home-sections";
import { HomeNewsList } from "../latest-news/latest-news";
import { HomeSponsors } from "../sponsors/home-sponsors";
import type { BoardLink } from "../town-square/home-hero-plaza";
import type { NoticeBoardContent } from "../town-square/town-square-scene";
import { LandingCommunityLink } from "./landing-community-link";
import { selectLandingContent } from "./landing-selection";
import { LandingHeroPreview } from "./landing-hero-preview";
import { LandingHero } from "./landing-hero";
import { LandingPreview } from "./landing-preview";
import { LandingSection } from "./landing-section";
import { LandingEvents, type LandingEventMedia } from "./landing-events";
import { LandingFooter } from "./landing-footer";
import { LandingProof } from "./landing-proof";
import { LandingStory } from "./landing-story";

type LandingPageProps = HomeSectionsProps & {
  /** `communities` is the public directory count, so every number on the landing matches /communities. */
  counts: HomeStatCounts;
  eventMedia?: ReadonlyMap<EventRowInput["id"], LandingEventMedia>;
  board: NoticeBoardContent;
  boardLink: BoardLink;
};

function EmptyMessage({ children }: { children: string }) {
  return (
    <p className="border-border bg-muted/45 text-foreground/80 rounded-xl border px-5 py-6 text-sm">
      {children}
    </p>
  );
}

export function LandingPage({
  counts,
  eventMedia,
  board,
  boardLink,
  featuredCommunities,
  upcomingEvents,
  recentEvents,
  latestNews = [],
  magazines = [],
  sponsors,
  signedIn,
  now,
}: LandingPageProps) {
  const t = useTranslations("redesign.landing");
  const featured = useTranslations("featuredCommunities");
  const discovery = useTranslations("homeDiscovery");
  const news = useTranslations("homeNews");
  const { hero, product, sections, closing } = selectLandingContent({
    featuredCommunities,
    upcomingEvents,
    recentEvents,
    latestNews,
    magazines,
  });
  const gallery = sections.communities;
  const accents = new Map(
    magazines.map(({ community, themeAccent }) => [
      community.slug,
      themeAccent,
    ]),
  );
  return (
    <>
      <ShellMain
        data-landing-page=""
        data-site-shell="hub"
        id="shell-content"
        tabIndex={-1}
        className="focus-visible:ring-ring relative w-full min-w-0 grow outline-none focus-visible:ring-2 focus-visible:ring-inset"
      >
        <LandingHero
          preview={
            <LandingHeroPreview
              featured={hero.featured}
              shortcuts={hero.shortcuts}
              overflow={hero.overflow}
              accents={accents}
              nextEvent={hero.event}
              latestNews={hero.news}
              now={now}
            />
          }
        />
        <LandingSection
          id="featured-communities"
          title={t("communities.title")}
          intro={t("communities.intro")}
          links={
            hero.featured
              ? []
              : [{ href: "/communities", label: featured("viewAll") }]
          }
        >
          {hero.featured ? (
            <ul
              className={cn(
                "grid gap-4 sm:grid-cols-2 sm:gap-5",
                gallery.length === 2 && "lg:grid-cols-3",
                gallery.length === 3 && "lg:grid-cols-4",
              )}
            >
              {gallery.map((item) => (
                <li className="min-w-0" key={item.community.slug}>
                  <LandingCommunityLink
                    item={item}
                    accent={accents.get(item.community.slug)}
                    cover
                  />
                </li>
              ))}
              <li className="min-w-0">
                <Link
                  href="/communities"
                  className="group border-border hover:bg-muted/40 focus-visible:ring-ring flex h-full min-h-24 items-center justify-between gap-4 rounded-xl border p-4 outline-none focus-visible:ring-2 sm:items-start sm:p-5 lg:flex-col lg:justify-center"
                >
                  <span className="max-w-[14ch] text-xl leading-tight font-semibold tracking-tight wrap-anywhere underline-offset-4 group-hover:underline sm:text-2xl">
                    {t("communities.seeAll", {
                      count: counts.communities,
                    })}
                  </span>
                  <ArrowRight aria-hidden className="size-5 shrink-0" />
                </Link>
              </li>
            </ul>
          ) : (
            <EmptyMessage>{t("communities.empty")}</EmptyMessage>
          )}
        </LandingSection>
        <LandingPreview
          community={product}
          accent={product && accents.get(product.community.slug)}
        />
        <LandingEvents
          upcoming={sections.upcoming}
          recent={sections.recent}
          hasUpcoming={!!hero.event}
          eventMedia={eventMedia}
          now={now}
        />
        <LandingSection
          id="magazines"
          title={t("magazines.title")}
          intro={t("magazines.intro")}
          links={
            sections.magazines.length === 0 || sections.magazines.length === 4
              ? [{ href: "/magazines", label: discovery("allMagazines") }]
              : []
          }
        >
          {sections.magazines.length > 0 ? (
            <HomeMagazineShelf magazines={sections.magazines} redesigned />
          ) : (
            <EmptyMessage>{t("magazines.empty")}</EmptyMessage>
          )}
        </LandingSection>
        <LandingSection
          id="latest-news"
          layout="rail"
          title={t("news.title")}
          intro={t("news.intro")}
          links={[
            { href: "/news", label: news("allNews") },
            { href: "/news/stories", label: news("allStories") },
          ]}
        >
          {sections.news.length ? (
            <div className="[&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_a]:py-2">
              <HomeNewsList
                items={sections.news}
                embedded
                featured
                sourceMode="public"
              />
            </div>
          ) : (
            <EmptyMessage>{t("news.empty")}</EmptyMessage>
          )}
        </LandingSection>
        {sponsors.length > 0 && (
          <div className="landing-width [&_a]:min-h-11">
            <HomeSponsors sponsors={sponsors} />
          </div>
        )}
        <LandingProof counts={counts} />
        <LandingStory
          communities={closing}
          communityAccents={accents}
          counts={counts}
          signedIn={!!signedIn}
        />
      </ShellMain>
      <LandingFooter
        board={board}
        boardLink={boardLink}
        counts={counts}
        signedIn={!!signedIn}
      />
    </>
  );
}
