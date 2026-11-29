import Image from "next/image";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import {
  presentEventRows,
  type EventRow,
  type EventRowInput,
} from "@/components/events/rows/event-rows";
import { EventRowAnchor } from "@/components/events/rows/event-row-anchor";
import { useEventRowLabels } from "@/components/events/rows/use-event-row-labels";
import { cn } from "@/lib/utils";
import { coverTone } from "../home-cover-tone";
import { LandingSectionHeading } from "./landing-section";
import { RecentGatherings } from "../recent-gatherings/recent-gatherings";
import { UpcomingEventList } from "../upcoming-events/upcoming-events";

export type LandingEventMedia = { url: string; alt?: string };

export function LandingEventImage({
  media,
  className,
}: {
  media: LandingEventMedia;
  className?: string;
}) {
  return (
    <div className={cn("relative overflow-hidden", className)}>
      <Image
        src={media.url}
        alt={media.alt ?? ""}
        fill
        unoptimized
        className="object-cover"
      />
    </div>
  );
}

function FeaturedEvent({
  row,
  media,
  toneKey,
}: {
  row: EventRow;
  media?: LandingEventMedia;
  toneKey: string;
}) {
  const t = useTranslations("redesign.landing.events");
  const Arrow = row.link?.kind === "external" ? ArrowUpRight : ArrowRight;

  return (
    <article className="border-border grid min-w-0 rounded-xl border">
      <EventRowAnchor
        link={row.link}
        className="group grid min-w-0 grid-cols-[minmax(6.5rem,1fr)_minmax(0,2.9fr)] overflow-hidden rounded-[inherit]"
        linkClassName="hover:bg-muted/40"
      >
        <div className="col-start-2 row-start-1 flex min-w-0 flex-col items-start justify-center gap-2 px-3 py-5 sm:px-6 sm:py-6">
          <h3 className="text-xl leading-tight font-semibold tracking-tight wrap-anywhere sm:text-3xl">
            {row.title}
          </h3>
          {!!row.placeParts.length && (
            <p className="text-foreground/80 text-sm wrap-anywhere">
              {row.placeParts.join(" · ")}
            </p>
          )}
          {row.host && (
            <p className="text-foreground/80 text-sm wrap-anywhere">
              {row.host}
            </p>
          )}
          {row.link && (
            <span className="mt-1 inline-flex items-center gap-2 text-sm font-medium underline-offset-4 group-hover:underline">
              {t("view")} <Arrow aria-hidden className="size-4 shrink-0" />
            </span>
          )}
        </div>
        <div
          className={cn(
            "col-start-1 row-start-1 flex min-w-0 flex-col justify-center gap-3 px-2 py-5 sm:px-4",
            coverTone(toneKey),
          )}
        >
          <time
            dateTime={row.dateTime ?? undefined}
            className="flex flex-col gap-1 font-mono uppercase"
          >
            <span className="text-4xl leading-none font-semibold tracking-tight tabular-nums sm:text-6xl">
              {row.day}
            </span>
            <span className="text-sm font-medium sm:text-base">
              {row.month}
            </span>
            <span className="text-xs">
              {[row.weekday, row.year].filter(Boolean).join(" ")}
            </span>
            {row.time && <span className="text-xs">{row.time}</span>}
          </time>
          <span className="w-fit max-w-full rounded-sm border border-current/35 px-1 py-1 font-mono text-xs wrap-anywhere">
            {row.kind.label}
          </span>
        </div>
        {media && (
          <LandingEventImage
            media={media}
            className="col-span-2 col-start-1 row-start-2 aspect-[2.6] max-h-56"
          />
        )}
      </EventRowAnchor>
    </article>
  );
}

function EventLead({
  event,
  media,
  now,
}: {
  event: EventRowInput;
  media?: LandingEventMedia;
  now?: Date;
}) {
  const labels = useEventRowLabels();
  const locale = useLocale();
  const [row] = presentEventRows([event], { labels, locale, now });
  if (!row) return null;

  return (
    <FeaturedEvent
      row={row}
      media={media}
      toneKey={event.slug ?? String(event.id)}
    />
  );
}

function eventThumbnail(media?: LandingEventMedia) {
  return media ? (
    <LandingEventImage media={media} className="h-11 w-14 rounded-md" />
  ) : null;
}

export function LandingEvents({
  upcoming,
  recent,
  hasUpcoming,
  eventMedia,
  now,
}: {
  upcoming: readonly EventRowInput[];
  recent: readonly EventRowInput[];
  hasUpcoming: boolean;
  eventMedia?: ReadonlyMap<EventRowInput["id"], LandingEventMedia>;
  now?: Date;
}) {
  const t = useTranslations("redesign.landing.events");
  const events = useTranslations("events");
  const [lead, ...more] = upcoming;
  const recentLead = lead ? undefined : recent[0];

  return (
    <section
      id="upcoming-events"
      data-section="upcoming-events"
      aria-labelledby="upcoming-events-title"
      className="border-border border-t"
    >
      <div className="landing-width py-12 sm:py-18">
        <div
          data-landing-program=""
          className={cn(
            "grid min-w-0 items-start gap-5 sm:gap-8",
            more.length > 0 && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]",
          )}
        >
          <div className="grid max-w-2xl min-w-0 content-start gap-4">
            <LandingSectionHeading
              id="upcoming-events-title"
              layout="stacked"
              title={t("title")}
              intro={t("intro")}
              links={[{ href: "/events", label: events("viewAll") }]}
            />
            {lead ? (
              <EventLead
                event={lead}
                media={eventMedia?.get(lead.id)}
                now={now}
              />
            ) : hasUpcoming ? null : (
              <UpcomingEventList events={[]} now={now} nextTone="ink" />
            )}
          </div>
          {more.length > 0 && (
            <div className="border-border min-w-0 border-t">
              <UpcomingEventList
                events={more}
                now={now}
                compact
                markNext={false}
                nextTone="ink"
                renderMedia={(event) =>
                  eventThumbnail(eventMedia?.get(event.id))
                }
              />
            </div>
          )}
        </div>
        <RecentGatherings
          events={recentLead ? recent.slice(1) : recent}
          now={now}
          embeddedTitle={t("recent")}
          lead={
            recentLead && (
              <EventLead
                event={recentLead}
                media={eventMedia?.get(recentLead.id)}
                now={now}
              />
            )
          }
          renderMedia={(event) => eventThumbnail(eventMedia?.get(event.id))}
        />
      </div>
    </section>
  );
}
