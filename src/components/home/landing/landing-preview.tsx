import {
  ArrowUpRight,
  BookOpen,
  Bot,
  CalendarDays,
  Compass,
  MessageSquare,
  Newspaper,
  UsersRound,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { AitLogo } from "@/components/ait-logo";
import { Link } from "@/i18n/navigation";
import { LandingCommunityMark } from "./landing-community-link";
import type { LandingCommunity } from "./landing-communities";

const sidebar = [
  { href: "/communities", label: "explore", icon: Compass },
  { href: "/members", label: "members", icon: UsersRound },
  { href: "/agents", label: "agents", icon: Bot },
] as const;

const channels = [
  { href: "/forum", label: "forum", icon: MessageSquare },
  { href: "/events", label: "events", icon: CalendarDays },
  { href: "/magazines", label: "magazines", icon: BookOpen },
  { href: "/news", label: "news", icon: Newspaper },
] as const;

export function LandingPreview({
  community,
  accent,
}: {
  community?: LandingCommunity;
  accent?: string | null;
}) {
  const t = useTranslations("redesign.landing");
  const nav = useTranslations("nav");
  const featured = useTranslations("featuredCommunities");
  const memberCount = community?.community.memberCount;

  return (
    <section
      aria-labelledby="landing-preview-title"
      className="dark border-border bg-background text-foreground border-y"
    >
      <div className="landing-width py-12 sm:py-18 lg:py-22">
        <div className="mb-6 max-w-3xl sm:mb-9">
          <h2
            id="landing-preview-title"
            className="text-3xl leading-tight font-semibold tracking-[-0.035em] text-balance sm:text-5xl"
          >
            {t("product.title")}
          </h2>
          <p className="text-foreground/75 mt-3 max-w-xl text-base leading-relaxed text-pretty sm:text-lg">
            {t("product.intro")}
          </p>
        </div>
        <div className="border-border bg-card grid min-w-0 overflow-hidden rounded-2xl border sm:grid-cols-[minmax(12rem,1fr)_minmax(0,3fr)]">
          <nav
            aria-label={t("product.sidebar")}
            className="bg-background border-border min-w-0 border-b px-4 py-3 sm:border-r sm:border-b-0 sm:p-5 lg:p-6"
          >
            <div className="border-border min-w-0 border-b pb-3 sm:pb-5">
              {community ? (
                <>
                  <Link
                    href={`/communities/${community.community.slug}`}
                    className="focus-visible:ring-ring flex min-h-11 min-w-0 items-center gap-3 rounded-md font-semibold wrap-anywhere underline-offset-4 outline-none hover:underline focus-visible:ring-2"
                  >
                    <LandingCommunityMark
                      item={community}
                      accent={accent}
                      className="size-10 shrink-0"
                    />
                    <span dir="auto">{community.community.name}</span>
                  </Link>
                  {community.community.description && (
                    <p
                      dir="auto"
                      className="text-muted-foreground mt-2 text-sm leading-relaxed wrap-anywhere"
                    >
                      {community.community.description}
                    </p>
                  )}
                </>
              ) : (
                <div className="flex min-h-11 items-center gap-3">
                  <AitLogo
                    aria-hidden
                    className="h-4 w-auto shrink-0 [&_circle]:fill-current"
                  />
                  <span className="font-semibold">{t("product.hub")}</span>
                </div>
              )}
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-2 sm:mt-3 sm:flex-col sm:gap-0.5">
              {sidebar.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-foreground/80 hover:bg-muted hover:text-foreground focus-visible:ring-ring flex min-h-11 items-center gap-2 rounded-md px-2 text-sm font-medium wrap-anywhere outline-none focus-visible:ring-2"
                  >
                    <Icon aria-hidden className="size-4 shrink-0" />
                    {nav(label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0 p-4 sm:p-6 lg:px-9">
            <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {t("previewSpaces")}
            </h3>
            <ul className="divide-border border-border mt-3 divide-y border-y">
              {channels.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-labelledby={`landing-channel-${label}`}
                    aria-describedby={`landing-channel-${label}-description`}
                    className="group hover:bg-muted focus-visible:ring-ring grid min-h-14 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 rounded-md py-2.5 outline-none focus-visible:ring-2 focus-visible:ring-inset sm:px-2"
                  >
                    <span className="border-border text-foreground/85 grid size-8 place-items-center rounded-md border sm:size-9">
                      <Icon aria-hidden className="size-4" />
                    </span>
                    <span className="grid min-w-0 gap-0.5 wrap-anywhere">
                      <span
                        id={`landing-channel-${label}`}
                        className="text-sm font-semibold underline-offset-4 group-hover:underline"
                      >
                        {nav(label)}
                      </span>
                      <span
                        id={`landing-channel-${label}-description`}
                        className="text-muted-foreground text-sm"
                      >
                        {label === "events"
                          ? t("product.eventsDescription")
                          : nav(`descriptions.${label}`)}
                      </span>
                    </span>
                    <ArrowUpRight
                      aria-hidden
                      className="text-muted-foreground size-4"
                    />
                  </Link>
                </li>
              ))}
            </ul>
            {memberCount != null && (
              <p
                data-slot="landing-preview-members"
                className="text-foreground/85 mt-4 flex items-center gap-2 font-mono text-xs tabular-nums sm:mt-5"
              >
                <UsersRound aria-hidden className="size-4 shrink-0" />
                {featured("membersCount", { count: memberCount })}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
