import { ArrowRight, ArrowUpRight, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { AitLogo } from "@/components/ait-logo";
import type { EventRowInput } from "@/components/events/rows/event-rows";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SectionLabel } from "@/components/ui/section-label";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { HomeNewsItem } from "@/server/news/home";
import { HomeNewsList } from "../latest-news/latest-news";
import { UpcomingEventList } from "../upcoming-events/upcoming-events";
import {
  LandingCommunityLink,
  LandingCommunityMark,
} from "./landing-community-link";
import type { LandingCommunity } from "./landing-communities";
import { LandingCommunityShortcut } from "./landing-community-shortcut";
import { LandingForumLink } from "./landing-forum-link";

export function LandingHeroPreview({
  featured,
  shortcuts,
  overflow,
  accents,
  nextEvent,
  latestNews,
  now,
}: {
  featured?: LandingCommunity;
  shortcuts: readonly LandingCommunity[];
  overflow: readonly LandingCommunity[];
  accents: ReadonlyMap<string, string | null | undefined>;
  nextEvent?: EventRowInput;
  latestNews?: HomeNewsItem;
  now?: Date;
}) {
  const t = useTranslations("redesign.landing");
  const events = useTranslations("events");
  const board = useTranslations("hero.board");
  return (
    <div className="bg-background border-border min-w-0 rounded-2xl border">
      <div className="bg-muted/65 border-border flex min-h-12 items-center gap-3 rounded-t-2xl border-b px-4">
        <AitLogo
          aria-hidden
          className="h-4 w-auto shrink-0 [&_circle]:fill-current"
        />
        <span className="bg-border h-4 w-px" aria-hidden />
        <SectionLabel as="p" bordered={false}>
          {t("preview")}
        </SectionLabel>
      </div>
      <div
        className={cn(
          "grid min-w-0",
          featured && "sm:grid-cols-[auto_minmax(0,1fr)]",
        )}
      >
        {featured && (
          <nav
            aria-label={t("previewCommunities")}
            className="border-border flex min-w-0 flex-wrap items-start gap-1 border-b p-2 sm:flex-col sm:border-r sm:border-b-0 sm:py-3"
          >
            <TooltipProvider>
              {shortcuts.map((item) => {
                const { slug } = item.community;
                return (
                  <LandingCommunityShortcut
                    key={slug}
                    community={item.community}
                  >
                    <LandingCommunityMark
                      item={item}
                      accent={accents.get(slug)}
                      className="size-8"
                    />
                  </LandingCommunityShortcut>
                );
              })}
            </TooltipProvider>
            {overflow.length > 0 ? (
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-11"
                    aria-label={t("previewMore")}
                    title={t("previewMore")}
                  >
                    <Plus aria-hidden />
                  </Button>
                </PopoverTrigger>
                <PopoverContent
                  aria-label={t("previewMore")}
                  align="start"
                  className="max-h-[min(24rem,70dvh)] max-w-[calc(100vw-2rem)] overflow-y-auto p-2 motion-reduce:animate-none"
                >
                  {overflow.map((item) => (
                    <LandingCommunityLink
                      key={item.community.slug}
                      item={item}
                      accent={accents.get(item.community.slug)}
                    />
                  ))}
                  <Link
                    href="/communities"
                    className="hover:bg-muted flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium"
                  >
                    {t("explore")} <ArrowRight aria-hidden className="size-4" />
                  </Link>
                </PopoverContent>
              </Popover>
            ) : (
              <Link
                href="/communities"
                className="hover:bg-muted flex min-h-11 items-center rounded-md px-2 py-1 text-xs font-medium underline-offset-4 hover:underline sm:max-w-28"
              >
                {t("explore")}
              </Link>
            )}
          </nav>
        )}
        <div className="min-w-0 px-3 pb-2 sm:px-5">
          {featured ? (
            <div id="landing-preview-community" className="py-2 sm:pt-5">
              <LandingCommunityLink
                item={featured}
                accent={accents.get(featured.community.slug)}
              />
            </div>
          ) : (
            <div className="bg-muted my-3 flex flex-col justify-center gap-2 rounded-lg p-4">
              <p className="text-foreground/80 max-w-sm text-sm">
                {t("communities.empty")}
              </p>
              <Link
                href="/communities"
                className="inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium hover:underline"
              >
                {t("explore")} <ArrowRight aria-hidden className="size-4" />
              </Link>
            </div>
          )}
          <div className="border-border border-t px-1 pt-3">
            <SectionLabel as="p" bordered={false}>
              {t("previewActivity")}
            </SectionLabel>
            {nextEvent ? (
              <div className="max-sm:[&_svg.lucide-arrow-right]:block">
                <UpcomingEventList
                  events={[nextEvent]}
                  now={now}
                  nextTone="ink"
                  compact
                />
              </div>
            ) : (
              <Link
                href="/events"
                className="text-muted-foreground flex min-h-11 items-center gap-2 py-2 text-sm underline-offset-4 hover:underline"
              >
                {board("empty")} {events("viewAll")}
                <ArrowUpRight aria-hidden className="size-3.5 shrink-0" />
              </Link>
            )}
            <div className="pt-3 [&_h3_a]:inline-flex [&_h3_a]:min-h-11 [&_h3_a]:items-center [&_h3_a]:wrap-anywhere [&_li]:py-2 [&_ol]:border-b-0">
              <SectionLabel as="h2" bordered={false}>
                {t("previewLatest")}
              </SectionLabel>
              {latestNews && (
                <HomeNewsList
                  items={[latestNews]}
                  embedded
                  sourceMode="public"
                />
              )}
              <LandingForumLink />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
