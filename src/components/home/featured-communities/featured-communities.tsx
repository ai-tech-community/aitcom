"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { CommunityCardCover } from "@/components/communities/discover/community-card-cover";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MoreLink } from "@/components/ui/more-link";
import { SectionLabel } from "@/components/ui/section-label";
import { SpaceAvatar } from "@/components/communities/rooms/space-avatar";
import { getInitials } from "@/lib/avatar";
import { cn } from "@/lib/utils";
import {
  pickHomeCommunities,
  type FeaturedCommunityCard,
} from "@/server/communities/featured";

/** Compact community gallery, with real membership and a small town-square scene. */
export function FeaturedCommunities({
  communities,
  embedded = false,
  redesigned = false,
}: {
  communities: FeaturedCommunityCard[];
  embedded?: boolean;
  redesigned?: boolean;
}) {
  const t = useTranslations("featuredCommunities");
  const items = pickHomeCommunities(communities);
  if (items.length === 0) return null;
  const browse = (
    <MoreLink
      href="/communities"
      className={
        redesigned
          ? "text-foreground min-h-11 font-sans text-sm font-medium tracking-normal"
          : undefined
      }
    >
      {t("viewAll")}
    </MoreLink>
  );

  return (
    <section
      aria-labelledby="featured-communities-title"
      className={embedded ? "min-w-0" : "px-6 py-10 sm:px-12"}
    >
      {redesigned ? (
        <div className="border-border flex flex-wrap items-center justify-between gap-x-4 border-b">
          <SectionLabel id="featured-communities-title" bordered={false}>
            {t("title")}
          </SectionLabel>
          {browse}
        </div>
      ) : (
        <SectionLabel id="featured-communities-title" className="pb-4">
          {t("title")}
        </SectionLabel>
      )}
      <ul
        className={cn(
          "mt-5 grid grid-cols-2 gap-3 sm:gap-4",
          items.length > 4 && "xl:grid-cols-3",
          redesigned && "grid-cols-1 min-[400px]:grid-cols-2",
        )}
      >
        {items.map((community) => (
          <li key={community.slug} className="min-w-0">
            <CommunityCard
              community={community}
              members={
                community.memberCount === null
                  ? null
                  : t("membersCount", { count: community.memberCount })
              }
            />
          </li>
        ))}
      </ul>
      {redesigned ? null : <div className="mt-4 text-right">{browse}</div>}
    </section>
  );
}

function CommunityCard({
  community,
  members,
}: {
  community: FeaturedCommunityCard;
  /** Null when this viewer may not see the count: no line, no figures. */
  members: string | null;
}) {
  const { slug } = community;
  const id = `featured-community-${slug}`;

  return (
    <Link
      href={`/communities/${slug}`}
      aria-labelledby={`${id}-name`}
      aria-describedby={`${id}-about`}
      className="group border-border hover:border-foreground/30 hover:bg-muted/40 focus-visible:ring-ring/50 flex h-full flex-col overflow-hidden rounded-xl border transition-colors outline-none focus-visible:ring-[3px]"
    >
      <CommunityCardCover slug={slug} memberCount={community.memberCount} />
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-3 sm:p-4">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
          {community.logoUrl ? (
            <Avatar size="default" className="size-9 shrink-0 rounded-md">
              <AvatarImage src={community.logoUrl} alt="" />
              <AvatarFallback>{getInitials(community.name)}</AvatarFallback>
            </Avatar>
          ) : (
            <SpaceAvatar name={community.name} />
          )}
          <span
            id={`${id}-name`}
            className="line-clamp-2 min-w-0 flex-1 text-base leading-snug font-semibold break-words"
          >
            {community.name}
          </span>
        </div>
        <div id={`${id}-about`} className="flex flex-1 flex-col gap-3">
          {community.description ? (
            <p className="text-muted-foreground line-clamp-2 text-sm leading-relaxed break-words">
              {community.description}
            </p>
          ) : null}
          {members !== null ? (
            <span className="text-muted-foreground mt-auto font-mono text-xs">
              {members}
            </span>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
