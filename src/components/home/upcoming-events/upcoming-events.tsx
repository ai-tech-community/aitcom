import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MoreLink } from "@/components/ui/more-link";
import { SectionLabel } from "@/components/ui/section-label";
import { useEventRowLabels } from "@/components/events/rows/use-event-row-labels";
import { TimetableRow } from "@/components/events/rows/timetable-row";
import {
  presentEventRows,
  type EventRowInput,
} from "@/components/events/rows/event-rows";

/**
 * Homepage "Upcoming events": a timetable of shared `TimetableRow`s. The
 * soonest event carries the square's `* NEXT UP` pin, the section's only
 * orange; hackathons get a stronger outline badge. No header row: the date
 * block, title and badge name themselves.
 */
export function UpcomingEvents({
  events,
  now,
  embedded = false,
}: {
  events: readonly EventRowInput[];
  now?: Date;
  embedded?: boolean;
}) {
  const t = useTranslations("events");

  return (
    <section
      aria-labelledby="upcoming-events-title"
      className={embedded ? "min-w-0" : "px-6 py-12 sm:px-12"}
    >
      <SectionLabel id="upcoming-events-title" className="pb-4">
        {t("title")}
      </SectionLabel>

      <UpcomingEventList events={events} now={now} />

      <div className="mt-4 text-right">
        <MoreLink href="/events">{t("viewAll")}</MoreLink>
      </div>
    </section>
  );
}

export function UpcomingEventList({
  events,
  now,
  nextTone,
  markNext = true,
  compact = false,
  renderMedia,
}: {
  events: readonly EventRowInput[];
  now?: Date;
  nextTone?: "accent" | "ink";
  markNext?: boolean;
  compact?: boolean;
  renderMedia?: (event: EventRowInput) => ReactNode;
}) {
  const locale = useLocale();
  const t = useTranslations("events");
  const board = useTranslations("hero.board");
  const labels = useEventRowLabels();
  const rows = presentEventRows(events, { locale, now, labels });

  if (!rows.length) {
    return (
      <p className="text-muted-foreground mt-8 text-base leading-relaxed">
        {t("noEvents")}
      </p>
    );
  }

  return (
    <ol className="divide-border border-border divide-y border-b">
      {rows.map((row, index) => {
        const source = events[index];
        const media = source && renderMedia?.(source);
        return (
          <li
            key={row.key}
            className={
              media
                ? "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"
                : undefined
            }
          >
            <TimetableRow
              row={row}
              isNext={markNext && index === 0}
              compact={compact}
              nextLabel={board("label")}
              nextTone={nextTone}
            />
            {media}
          </li>
        );
      })}
    </ol>
  );
}
