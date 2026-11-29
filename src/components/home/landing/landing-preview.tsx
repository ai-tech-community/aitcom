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
      <div className="landing-width py-12 sm:py-16">
        <div className="mb-8 grid items-end gap-3 lg:mb-10 lg:grid-cols-[1.25fr_1fr] lg:gap-16">
          <h2
            id="landing-preview-title"
            className="text-3xl leading-tight font-semibold tracking-[-0.035em] text-balance sm:text-5xl"
          >
            {t("product.title")}
          </h2>
          <p className="text-foreground/75 max-w-[48ch] text-base leading-relaxed text-pretty sm:text-lg">
            {t("product.intro")}
          </p>
        </div>
        <div className="grid min-w-0 items-start gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
          <nav
            aria-label={t("product.sidebar")}
            className="bg-card border-border min-w-0 rounded-xl border p-5 sm:p-7"
          >
            <div className="border-border min-w-0 border-b pb-5">
              {community ? (
                <>
                  <Link
                    href={`/communities/${community.community.slug}`}
                    className="focus-visible:ring-ring flex min-h-11 min-w-0 items-center gap-4 rounded-md text-xl leading-tight font-semibold tracking-tight wrap-anywhere underline-offset-4 outline-none hover:underline focus-visible:ring-2 sm:text-2xl"
                  >
                    <LandingCommunityMark
                      item={community}
                      accent={accent}
                      className="size-14 shrink-0 rounded-lg text-xl"
                    />
                    <span dir="auto">{community.community.name}</span>
                  </Link>
                  {community.community.description && (
                    <p
                      dir="auto"
                      className="text-foreground/75 mt-4 line-clamp-3 text-base leading-relaxed wrap-anywhere"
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
            <ul className="mt-2 flex flex-wrap gap-x-4">
              {sidebar.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="text-foreground/80 hover:bg-muted hover:text-foreground focus-visible:ring-ring flex min-h-11 items-center gap-2 rounded-sm text-sm font-medium wrap-anywhere outline-none focus-visible:ring-2"
                  >
                    <Icon aria-hidden className="size-4 shrink-0" />
                    {nav(label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="min-w-0">
            <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">
              {t("previewSpaces")}
            </h3>
            <ul className="divide-border border-border mt-4 divide-y border-y">
              {channels.map(({ href, label, icon: Icon }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-labelledby={`landing-channel-${label}`}
                    aria-describedby={`landing-channel-${label}-description`}
                    className="group hover:bg-muted focus-visible:ring-ring grid min-h-16 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-sm py-3 outline-none focus-visible:ring-2 focus-visible:ring-inset"
                  >
                    <span className="text-foreground/75 grid size-6 place-items-center">
                      <Icon aria-hidden className="size-5" />
                    </span>
                    <span className="grid min-w-0 items-baseline gap-x-4 gap-y-1 wrap-anywhere sm:grid-cols-[minmax(6rem,0.6fr)_minmax(0,1.4fr)]">
                      <span
                        id={`landing-channel-${label}`}
                        className="text-base font-semibold underline-offset-4 group-hover:underline"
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
          </div>
        </div>
      </div>
    </section>
  );
}
