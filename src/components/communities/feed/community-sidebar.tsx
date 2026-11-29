"use client";

import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { upcomingEvents } from "@/lib/event-time";
import { Link } from "@/i18n/navigation";
import { ArrowUpRight, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";
import { CommunitySectorNews } from "./community-sector-news";
import { CommunitySidebarHeading } from "./community-sidebar-heading";
import { CommunityUpcomingEvents } from "./community-upcoming-events";

export { SIDEBAR_EVENTS_SHOWN } from "./community-upcoming-events";

interface CommunitySidebarProps {
  slug: string;
  /** "Now" for picking upcoming events; tests pin it. */
  now?: Date;
  hideEmptyNews?: boolean;
  home?: boolean;
  showEvents?: boolean;
}

/**
 * Supporting context beside the feed: sector news, links, what is coming
 * up, and the ideas members back most. The description and who is here sit
 * above it in `CommunityAbout`. Discussions live in the feed itself.
 * Sections with nothing to show are left out rather than saying "none".
 */
export function CommunitySidebar({
  slug,
  now,
  hideEmptyNews = false,
  home = false,
  showEvents = true,
}: CommunitySidebarProps) {
  const t = useTranslations("communities.profile");
  const tCommon = useTranslations("common");

  const { data: eventsData, isLoading: eventsLoading } =
    api.events.getCommunityEvents.useQuery(
      { communitySlug: slug },
      showEvents ? undefined : { enabled: false },
    );
  const { data: ideasData } = api.forum.getIdeas.useQuery({
    communitySlug: slug,
    sort: "votes",
  });
  const { data: links } = api.links.list.useQuery({ communitySlug: slug });

  const ideas = (ideasData ?? [])
    .filter((idea) => (idea.voteCount ?? 0) > 0)
    .slice(0, 3);

  return (
    <div className={cn("flex flex-col gap-8", home && "gap-6")}>
      <CommunitySectorNews slug={slug} home={home} hideEmpty={hideEmptyNews} />

      {links && links.length > 0 ? (
        <section data-sidebar-section="links">
          <CommunitySidebarHeading title={t("links")} />
          <div className={home ? "divide-border divide-y" : "mt-3 space-y-1"}>
            {links.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target={link.url.startsWith("http") ? "_blank" : undefined}
                rel={
                  link.url.startsWith("http")
                    ? "noopener noreferrer"
                    : undefined
                }
                className={
                  home
                    ? "hover:bg-secondary/50 focus-visible:ring-ring/50 flex min-h-11 items-center gap-2 rounded-sm py-2 text-sm outline-none focus-visible:ring-[3px]"
                    : "border-border hover:bg-secondary/50 flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm transition-colors"
                }
              >
                {link.emoji ? (
                  <span className="shrink-0">{link.emoji}</span>
                ) : null}
                <span
                  className={
                    home
                      ? "min-w-0 flex-1 font-medium wrap-break-word"
                      : "truncate font-medium"
                  }
                  dir={home ? "auto" : undefined}
                >
                  {link.label}
                </span>
                {home ? (
                  <ArrowUpRight
                    aria-hidden="true"
                    className="text-muted-foreground size-3.5 shrink-0"
                  />
                ) : null}
              </a>
            ))}
          </div>
        </section>
      ) : null}

      {showEvents && (
        <CommunityUpcomingEvents
          slug={slug}
          events={upcomingEvents(eventsData ?? [], now)}
          pending={eventsLoading}
          now={now}
        />
      )}

      {ideas.length > 0 ? (
        <section data-sidebar-section="ideas">
          <CommunitySidebarHeading
            title={t("topIdeas")}
            linkHref={`/communities/${slug}/ideas`}
            linkLabel={tCommon("viewAll")}
          />
          <div className="mt-3 space-y-1">
            {ideas.map((idea) => (
              <Link
                key={idea.id}
                href={`/communities/${slug}/ideas` as never}
                className="border-border hover:bg-secondary/50 flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors"
              >
                <div className="flex shrink-0 flex-col items-center gap-0.5 px-1">
                  <ChevronUp className="text-muted-foreground size-3" />
                  <span className="font-mono text-xs font-semibold">
                    {idea.voteCount ?? 0}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{idea.title}</p>
                  <p className="text-muted-foreground text-xs">
                    {idea.authorName}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
