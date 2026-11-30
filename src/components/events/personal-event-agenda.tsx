"use client";

import { useLocale, useTranslations } from "next-intl";
import { MapPin } from "lucide-react";
import { TABLE_SWATCH } from "@/lib/events/agenda-tables";
import { SectionLabel } from "@/components/ui/section-label";
import { Button } from "@/components/ui/button";
import { DEFAULT_EVENT_TIMEZONE, isValidTimeZone } from "@/lib/event-time";
import { api } from "@/trpc/react";

export function PersonalEventAgenda({
  eventId,
  timezone,
  ended,
}: {
  eventId: number;
  timezone?: string | null;
  ended: boolean;
}) {
  const t = useTranslations("personalEventAgenda");
  const colors = useTranslations("agendaTableColors");
  const locale = useLocale();
  const agenda = api.events.myMatchingAgenda.useQuery(
    { eventId },
    {
      refetchOnWindowFocus: true,
      refetchInterval: (query) => (query.state.data && !ended ? 30_000 : false),
    },
  );

  if (agenda.isError && !agenda.data)
    return (
      <div className="flex items-center gap-2 text-sm">
        <span>{t("loadError")}</span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void agenda.refetch()}
        >
          {t("retry")}
        </Button>
      </div>
    );
  if (!agenda.data) return null;

  const items = [
    ...agenda.data.program.map(({ title, start, end, location }) => ({
      location,
      table: null,
      title,
      start,
      end,
    })),
    ...agenda.data.meetings.map(({ partnerName, start, end, table }) => ({
      table,
      location: null,
      title: t("meeting", { name: partnerName }),
      start,
      end,
    })),
  ].sort((a, b) => a.start - b.start || a.end - b.end);
  const zone = isValidTimeZone(timezone) ? timezone : DEFAULT_EVENT_TIMEZONE;
  const format = new Intl.DateTimeFormat(locale, {
    timeZone: zone,
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });

  return (
    <section aria-labelledby="personal-event-agenda" className="space-y-3">
      <SectionLabel id="personal-event-agenda">{t("heading")}</SectionLabel>
      {items.length ? (
        <ol className="divide-border divide-y">
          {items.map(({ start, end, title, table, location }, index) => (
            <li key={index} className="grid gap-1 py-3">
              <span className="text-muted-foreground text-sm tabular-nums">
                {format.formatRange(start, end)}
              </span>
              <span className="font-medium">{title}</span>
              {table || location ? (
                <span className="text-muted-foreground inline-flex items-center gap-2 text-sm">
                  {table ? (
                    <>
                      <span
                        aria-hidden="true"
                        className="border-foreground/30 size-3 shrink-0 rounded-full border"
                        style={{ backgroundColor: TABLE_SWATCH[table.color] }}
                      />
                      {colors(table.color)} · {table.label}
                    </>
                  ) : (
                    <>
                      <MapPin
                        aria-hidden="true"
                        className="size-3.5 shrink-0"
                      />
                      {location}
                    </>
                  )}
                </span>
              ) : null}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground text-sm">{t("empty")}</p>
      )}
    </section>
  );
}
