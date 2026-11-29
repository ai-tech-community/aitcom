"use client";

import { useTranslations } from "next-intl";
import { LockKeyhole } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { SpaceAvatar } from "@/components/communities/rooms/space-avatar";
import { MemberStackView } from "@/components/communities/member-stack";
import { getInitials } from "@/lib/avatar";
import {
  ActivityLine,
  DistanceLine,
  NextEventLine,
  OpenRoomsLine,
  type DirectoryItem,
} from "./community-signals";
import { JoinAction } from "./join-action";
import { DirectoryCardCover } from "./directory-card-cover";
import { cn } from "@/lib/utils";
import { placeOf } from "@/server/communities/directory";

/**
 * A community in the directory grid. Leads with what is alive — people
 * active recently, the next event and where — and shows only the signals
 * that are there, so a quiet community reads as a calm card, not a list
 * of "nothing". Ends with the join control, so joining needs no detour.
 *
 * The card is not one big link (a button cannot live inside a link): the
 * name is the link, stretched over the card with `after:inset-0`, and the
 * join control sits above it.
 */
export function CommunityCard({
  community,
  showDistance = false,
  redesigned = false,
}: {
  community: DirectoryItem;
  /** Show how far it is (when sorting by distance). */
  showDistance?: boolean;
  redesigned?: boolean;
}) {
  const t = useTranslations("communities.discover");
  const td = useTranslations("redesign.discovery");
  const {
    slug,
    name,
    description,
    logoUrl,
    memberCount,
    faces,
    nextEvent,
    wants,
  } = community;
  const place = nextEvent ? placeOf(nextEvent) : null;
  const intent = wants.find((want) => want !== "meet") ?? wants[0];
  const pitch = redesigned ? description?.trim() : description;
  const id = `community-card-${slug}`;
  const policy =
    redesigned && community.joinPolicy !== "open"
      ? td(community.joinPolicy)
      : null;
  const distance = showDistance ? community.distanceKm : null;
  // Null counts are ones this viewer may not see (a private community's
  // outsiders, ADR-0050): the card leaves them out rather than show zero.
  const activeRecently = community.activeRecently ?? 0;
  const openRooms = community.openRooms ?? 0;
  const alive =
    distance !== null ||
    activeRecently > 0 ||
    community.nextEvent !== null ||
    openRooms > 0;

  return (
    <article
      id={redesigned ? id : undefined}
      aria-labelledby={`${id}-name`}
      className={cn(
        "group border-border bg-card hover:border-foreground/30 has-[a:focus-visible]:border-ring has-[a:focus-visible]:ring-ring/50 relative flex h-full flex-col gap-4 rounded-xl border p-6 shadow-sm transition-colors has-[a:focus-visible]:ring-[3px]",
        redesigned &&
          "scroll-mt-16 gap-3 overflow-hidden p-4 shadow-none motion-reduce:transition-none",
      )}
    >
      {redesigned ? (
        <DirectoryCardCover
          slug={slug}
          name={name}
          memberCount={memberCount}
          intent={intent}
          place={place}
        />
      ) : null}
      <div className="flex items-start gap-3">
        {logoUrl ? (
          <Avatar className="pointer-events-none size-10 shrink-0 rounded-md">
            <AvatarImage src={logoUrl} alt="" />
            <AvatarFallback>{getInitials(name)}</AvatarFallback>
          </Avatar>
        ) : (
          <SpaceAvatar name={name} className="pointer-events-none size-10" />
        )}
        <div className="flex min-w-0 flex-1 items-start justify-between gap-2">
          <h3
            id={`${id}-name`}
            title={name}
            className={cn(
              "line-clamp-2 text-base leading-snug font-semibold text-balance wrap-break-word",
              redesigned && "text-lg leading-snug tracking-tight",
            )}
          >
            <Link
              href={`/communities/${slug}`}
              prefetch={redesigned ? false : undefined}
              aria-describedby={
                policy ? `${id}-policy ${id}-about` : `${id}-about`
              }
              className="outline-none group-hover:underline group-hover:underline-offset-4 after:absolute after:inset-0 after:rounded-xl"
            >
              {name}
            </Link>
          </h3>
          {policy ? (
            <Badge
              variant="outline"
              className="mt-0.5 ml-auto h-5 px-1"
              title={policy}
            >
              <LockKeyhole aria-hidden />
              <span id={`${id}-policy`} className="sr-only">
                {policy}
              </span>
            </Badge>
          ) : null}
          {community.isNew ? (
            <Badge variant="secondary" className="mt-0.5">
              {t("isNew")}
            </Badge>
          ) : null}
        </div>
      </div>

      <div
        id={`${id}-about`}
        className={cn("flex flex-1 flex-col gap-4", redesigned && "gap-3")}
      >
        {pitch ? (
          <p
            className={cn(
              "text-muted-foreground line-clamp-2 text-sm leading-relaxed wrap-break-word",
              redesigned && "text-foreground line-clamp-3",
            )}
          >
            {pitch}
          </p>
        ) : null}
        {alive ? (
          <div className="space-y-1.5">
            {distance !== null ? <DistanceLine km={distance} /> : null}
            {activeRecently > 0 ? (
              <ActivityLine count={activeRecently} />
            ) : null}
            {nextEvent ? <NextEventLine event={nextEvent} /> : null}
            {openRooms > 0 ? <OpenRoomsLine count={openRooms} /> : null}
          </div>
        ) : null}
        <div
          className={cn(
            "border-border mt-auto flex flex-wrap items-center justify-between gap-3 border-t pt-4",
            redesigned && "gap-2 pt-3",
          )}
        >
          {memberCount !== null ? (
            <div className="flex min-w-0 items-center gap-2">
              {/* Clicks pass through to the card link (no tooltips here). */}
              <div aria-hidden="true" className="pointer-events-none">
                <MemberStackView faces={faces} total={memberCount} />
              </div>
              <span
                className={cn(
                  "text-muted-foreground text-xs whitespace-nowrap tabular-nums",
                  redesigned && "font-mono",
                )}
              >
                {t("membersCount", { count: memberCount })}
              </span>
            </div>
          ) : (
            // Keeps the join control at the end of the row.
            <span aria-hidden="true" />
          )}
          <JoinAction
            slug={slug}
            name={name}
            joinPolicy={community.joinPolicy}
            redesigned={redesigned}
            returnAnchor={redesigned ? id : undefined}
            showOpenLink={redesigned}
            className={cn(
              "relative z-10 shrink-0",
              redesigned && "max-sm:min-h-11",
            )}
          />
        </div>
      </div>
    </article>
  );
}
