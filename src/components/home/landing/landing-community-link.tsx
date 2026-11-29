import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { AitLogo } from "@/components/ait-logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { HUB_SLUG } from "@/server/communities/hub";
import {
  communityCoverStyle,
  coverTone,
  coverVariation,
} from "../home-cover-tone";
import type { LandingCommunity } from "./landing-communities";

const monogramTones = [
  "bg-[color-mix(in_oklab,var(--info)_19%,var(--background))] text-foreground",
  "bg-[color-mix(in_oklab,var(--success)_19%,var(--background))] text-foreground",
] as const;

export function LandingCommunityCover({
  item,
  accent,
  className,
  compact = false,
}: {
  item: LandingCommunity;
  accent?: string | null;
  className?: string;
  compact?: boolean;
}) {
  const t = useTranslations("featuredCommunities");
  const { community } = item;
  const hasLogo = Boolean(community.logoUrl);
  const tone = hasLogo
    ? coverTone(community.slug)
    : monogramTones[coverVariation(community.slug) % monogramTones.length];

  return (
    <div
      data-slot="landing-community-cover"
      style={communityCoverStyle(accent)}
      className={cn(
        "relative isolate grid min-w-0 overflow-hidden",
        tone,
        compact ? "min-h-28 gap-2 p-2 sm:p-4" : "min-h-36 gap-4 p-4 sm:p-5",
        compact && "grid-rows-[minmax(0,1fr)_auto_auto]",
        className,
      )}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 border-t border-current/25"
      />
      {compact && (
        <p
          dir="auto"
          className="relative row-start-2 line-clamp-2 min-w-0 self-end text-start text-xs leading-tight font-semibold tracking-tight wrap-anywhere sm:text-lg"
        >
          {community.name}
        </p>
      )}
      <LandingCommunityMark
        item={item}
        artwork
        className={cn(
          "row-start-1 place-self-center tracking-tight",
          compact
            ? "size-9 rounded-md text-sm sm:size-12 sm:text-lg"
            : "size-20 rounded-xl text-3xl sm:size-24 sm:text-4xl",
          !hasLogo && "border border-current/30 bg-current/10",
        )}
      />
      {compact && community.memberCount !== null && (
        <p className="row-start-3 font-mono text-xs wrap-anywhere tabular-nums">
          {t("membersCount", { count: community.memberCount })}
        </p>
      )}
    </div>
  );
}

export function LandingCommunityLink({
  item,
  cover = false,
  accent,
}: {
  item: LandingCommunity;
  cover?: boolean;
  accent?: string | null;
}) {
  const t = useTranslations("featuredCommunities");
  const { community } = item;
  return (
    <Link
      href={`/communities/${community.slug}`}
      className={cn(
        "group focus-visible:ring-ring hover:bg-secondary/40 grid h-full min-w-0 rounded-xl outline-none focus-visible:ring-2",
        cover
          ? "border-border grid-rows-[auto_1fr] border"
          : "grid-cols-[auto_minmax(0,1fr)] items-start gap-3 p-2 sm:gap-4",
      )}
    >
      {cover ? (
        <LandingCommunityCover
          item={item}
          accent={accent}
          className="aspect-[2/1] max-h-60 w-full rounded-t-xl"
        />
      ) : (
        <LandingCommunityMark
          item={item}
          accent={accent}
          className="size-11 rounded-lg text-base sm:size-12"
        />
      )}
      <div
        className={cn(
          "flex min-w-0 justify-between gap-2",
          cover && "p-4 sm:p-5",
        )}
      >
        <div className="min-w-0">
          <p
            dir="auto"
            className="text-lg leading-tight font-semibold tracking-tight wrap-anywhere underline-offset-4 group-hover:underline sm:text-xl"
          >
            {community.name}
          </p>
          {community.description && (
            <p
              dir="auto"
              title={cover ? community.description : undefined}
              className={cn(
                "mt-1 text-sm leading-relaxed wrap-anywhere opacity-80",
                cover && "line-clamp-1",
              )}
            >
              {community.description}
            </p>
          )}
          {community.memberCount !== null && (
            <p className="mt-2 font-mono text-xs">
              {t("membersCount", { count: community.memberCount })}
            </p>
          )}
        </div>
        <ArrowRight aria-hidden className="mt-1 size-4 shrink-0" />
      </div>
    </Link>
  );
}

export function LandingCommunityMark({
  item: { community, initials },
  className,
  artwork = false,
  accent,
}: {
  item: LandingCommunity;
  className?: string;
  artwork?: boolean;
  accent?: string | null;
}) {
  return (
    <Avatar
      aria-hidden
      style={artwork ? undefined : communityCoverStyle(accent)}
      className={cn(
        "size-9 rounded-md",
        artwork
          ? "bg-transparent"
          : cn("border border-current/20", coverTone(community.slug)),
        className,
      )}
    >
      {community.logoUrl && (
        <AvatarImage
          src={community.logoUrl}
          alt=""
          className="bg-background object-contain"
        />
      )}
      <AvatarFallback
        className={cn(
          "rounded-none bg-transparent text-[length:inherit]",
          artwork ? "font-sans font-semibold" : "font-mono font-medium",
        )}
        style={{ color: "inherit" }}
      >
        {community.slug === HUB_SLUG && !community.logoUrl ? (
          <AitLogo className="w-2/3 [&_circle]:fill-current" />
        ) : (
          initials
        )}
      </AvatarFallback>
    </Avatar>
  );
}
