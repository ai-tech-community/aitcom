"use client";

import { useLocale, useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { CompactEventRow } from "@/components/events/rows/compact-event-row";
import { presentEventRows } from "@/components/events/rows/event-rows";
import { useEventRowLabels } from "@/components/events/rows/use-event-row-labels";
import { toCommunityEventRowInput } from "@/components/communities/events/community-event-rows";
import type { RouterOutputs } from "@/trpc/react";
import { CommunitySidebarHeading } from "./community-sidebar-heading";

/** The Overview shows up to three upcoming events and links to the full space. */
export const SIDEBAR_EVENTS_SHOWN = 3;

export function CommunityUpcomingEvents({
  slug,
  events,
  pending,
  now,
  className,
}: {
  slug: string;
  events: RouterOutputs["events"]["getCommunityEvents"];
  pending?: boolean;
  now?: Date;
  className?: string;
}) {
  const t = useTranslations("communities.profile");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const labels = useEventRowLabels();
  // Same rows as the community's events page, in their compact form.
  const eventRows = presentEventRows(
    events.slice(0, SIDEBAR_EVENTS_SHOWN).map((event) =>
      toCommunityEventRowInput(event, {
        communitySlug: slug,
        view: "published",
        isAdminOrOwner: false,
      }),
    ),
    { locale, labels, now },
  );
  return pending ? (
    <div className="space-y-2">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-14 rounded-lg" />
    </div>
  ) : eventRows.length > 0 ? (
    <section data-sidebar-section="events" className={className}>
      <CommunitySidebarHeading
        title={t("upcomingEvents")}
        linkHref={`/communities/${slug}/events`}
        linkLabel={tCommon("viewAll")}
      />
      <ol className="divide-border divide-y">
        {eventRows.map((row) => (
          <li key={row.key} className="min-w-0">
            <CompactEventRow
              row={row}
              withTime
              where={[...row.placeParts, row.kind.label].join(" · ")}
            />
          </li>
        ))}
      </ol>
    </section>
  ) : null;
}
