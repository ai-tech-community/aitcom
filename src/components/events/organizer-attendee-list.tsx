"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Download, Mail, UserCheck } from "lucide-react";
import { toast } from "sonner";

import {
  REGISTRATION_SOURCES,
  filterSourceAttendees,
  registrationSource,
  registrationSourceTotals,
  sourceFilter,
  type SourceFilter,
} from "@/lib/events/registration-source";
import { RegistrationSourceLinks } from "./registration-source-links";
import { cn } from "@/lib/utils";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { api, type RouterOutputs } from "@/trpc/react";
import {
  REGISTERED_ATTENDEE_STATUSES,
  attendeeStatusesForView,
  type AttendeeView as View,
} from "@/lib/events/attendee-views";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";

type AttendeesData = RouterOutputs["events"]["attendees"];
type Attendee = AttendeesData["rows"][number];
type Status = Attendee["status"];

const STATUS_BADGE: Record<
  Status,
  "success" | "warning" | "info" | "secondary" | "outline"
> = {
  registered: "success",
  waitlisted: "warning",
  pending_payment: "info",
  attended: "secondary",
  cancelled: "outline",
  payment_failed: "outline",
};

/**
 * The event organizer's view of who registered (ADR-0038). Every row comes
 * from the server's attendee read model, which has already applied the
 * privacy rule; this component only presents and filters.
 */
export function OrganizerAttendeeList({ eventId }: { eventId: number }) {
  const redesign = isOpenCommunitiesEnabled();
  const t = useTranslations("events.attendeeList");
  const tr = useTranslations("redesign.events");
  const locale = useLocale();
  const query = api.events.attendees.useQuery({ eventId });
  const [view, setView] = useState<View>("active");
  const [search, setSearch] = useState("");
  const [source, setSource] = useState<SourceFilter>("all");

  const shown = useMemo(() => {
    const rows = query.data?.rows ?? [];
    return filterSourceAttendees(
      rows,
      attendeeStatusesForView(view, redesign),
      source,
      search,
    );
  }, [query.data, view, source, search, redesign]);

  if (query.isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-6 w-64" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-20 w-full" />
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }
  if (query.isError || !query.data) {
    return (
      <ErrorState
        description={t("loadError")}
        onRetry={() => void query.refetch()}
      />
    );
  }

  const { counts, event, rows } = query.data;
  const registrationLinks = (
    <RegistrationSourceLinks eventId={eventId} secondary={redesign} />
  );
  if (rows.length === 0) {
    return (
      <div className="space-y-6">
        {!redesign ? registrationLinks : null}
        <EmptyState title={t("emptyTitle")} description={t("emptyHint")} />
        {redesign ? registrationLinks : null}
      </div>
    );
  }

  const count = (v: View) =>
    attendeeStatusesForView(v, redesign).reduce(
      (sum, status) => sum + counts[status],
      0,
    );
  const viewKeys: View[] = [
    "active",
    "registered",
    ...(redesign ? ["notCheckedIn" as const] : []),
    "waitlisted",
    ...(event.isPaid || counts.pending_payment > 0 ? ["pending" as const] : []),
    "attended",
    "cancelled",
  ];
  const views = viewKeys.map((value) => {
    const label =
      value === "notCheckedIn"
        ? tr("notCheckedIn")
        : redesign && value === "active"
          ? tr("activeAttendees")
          : t(`view.${value}`);
    return { value, label: `${label} ${count(value)}` };
  });

  const seats =
    event.maxAttendees !== null
      ? t("seats", {
          taken: REGISTERED_ATTENDEE_STATUSES.reduce(
            (sum, status) => sum + counts[status],
            0,
          ),
          max: event.maxAttendees,
        })
      : null;

  const sourceTools = (
    <>
      {registrationLinks}
      <section
        aria-label={t("sourceTotals")}
        className="space-y-2 border-t pt-4"
      >
        <h3 className="text-sm font-medium">{t("sourceTotals")}</h3>
        <p className="text-muted-foreground max-w-prose text-sm">
          {t("sourceHint")}
        </p>
        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {registrationSourceTotals(shown).map((total) => (
            <div
              key={total.source}
              className="flex flex-wrap items-baseline justify-between gap-2 text-sm"
            >
              <dt>{t(`sources.${total.source}`)}</dt>
              <dd className="text-muted-foreground tabular-nums">
                {t("sourceCounts", {
                  registrations: total.registrations,
                  checkedIn: total.checkedIn,
                })}
              </dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  );
  const summary = [
    redesign ? tr("activeAttendeeCount", { count: count("active") }) : null,
    t("summary.registered", { count: count("registered") }),
    t("summary.waitlisted", { count: count("waitlisted") }),
    t("summary.attended", { count: count("attended") }),
    seats,
  ].filter(Boolean);

  return (
    <div className={cn("space-y-4", redesign && "@container")}>
      {!redesign ? sourceTools : null}
      {redesign ? (
        <ul className="border-border flex flex-wrap gap-x-5 gap-y-2 border-b pb-4 text-sm font-medium tabular-nums">
          {summary.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground font-mono text-xs tracking-wider tabular-nums">
          {summary.join(" · ")}
        </p>
      )}

      <div
        className={cn(
          "flex flex-col gap-3",
          redesign
            ? "@5xl:flex-row @5xl:items-center @5xl:justify-between"
            : "sm:flex-row sm:items-center sm:justify-between",
        )}
      >
        <div
          className={cn(
            "max-w-full",
            redesign
              ? "-m-1 overflow-x-auto p-1"
              : "max-sm:-m-1 max-sm:overflow-x-auto max-sm:p-1",
          )}
        >
          <SegmentedControl
            aria-label={t("viewsLabel")}
            className={redesign ? "min-h-12" : undefined}
            options={views}
            value={view}
            onValueChange={setView}
          />
        </div>
        <div
          className={cn(
            "flex flex-col gap-2 sm:flex-row sm:items-center",
            redesign &&
              "max-sm:[&_a]:min-h-11 max-sm:[&_button]:min-h-11 max-sm:[&_input]:min-h-11",
          )}
        >
          <Select
            value={source}
            onValueChange={(value) => setSource(sourceFilter(value))}
          >
            <SelectTrigger aria-label={t("sourceFilter")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("allSources")}</SelectItem>
              {REGISTRATION_SOURCES.map((value) => (
                <SelectItem key={value} value={value}>
                  {t(`sources.${value}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="sm:max-w-64"
          />
          {/* The page's one primary action: the view on screen, as a file. */}
          <Button asChild>
            <a
              href={`/api/events/${encodeURIComponent(event.slug)}/attendees.csv?view=${view}&locale=${locale}&source=${source}&search=${encodeURIComponent(search)}`}
              download
            >
              <Download aria-hidden="true" />
              {t("download")}
            </a>
          </Button>
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState title={t("noMatches")} description={t("noMatchesHint")} />
      ) : (
        <ul
          className={cn(
            "divide-border border-border divide-y rounded-xl border",
            redesign &&
              "max-sm:[&_a]:inline-flex max-sm:[&_a]:min-h-11 max-sm:[&_a]:items-center max-sm:[&_button]:min-h-11 max-sm:[&_summary]:min-h-11 max-sm:[&_summary]:py-3",
          )}
        >
          {shown.map((row) => (
            <AttendeeRow key={row.registrationId} row={row} eventId={eventId} />
          ))}
        </ul>
      )}
      {redesign ? (
        <div className="space-y-5 pt-3 max-sm:[&_button]:min-h-11">
          {sourceTools}
        </div>
      ) : null}
    </div>
  );
}

function AttendeeRow({ row, eventId }: { row: Attendee; eventId: number }) {
  const t = useTranslations("events.attendeeList");
  const tr = useTranslations("redesign.events");
  const redesign = isOpenCommunitiesEnabled();
  const locale = useLocale();
  const registeredAt = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(row.registeredAt));
  const memberSince = row.communityMemberSince
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium" }).format(
        new Date(row.communityMemberSince),
      )
    : null;

  const metadata = (
    <p className="text-muted-foreground mt-1 text-xs">
      {[
        memberSince ? t("memberSince", { date: memberSince }) : t("notMember"),
        t("pastEvents", { count: row.pastEventsAttended }),
        row.paymentStatus ? t("payment", { status: row.paymentStatus }) : null,
      ]
        .filter(Boolean)
        .join(" · ")}
    </p>
  );
  const profile = row.detailsShared ? (
    row.profile ? (
      <details className="mt-2 text-sm">
        <summary className="text-muted-foreground hover:text-foreground cursor-pointer">
          {t("profile")}
        </summary>
        <dl className="mt-2 grid gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
          {row.profile.company ? (
            <Detail term={t("company")}>{row.profile.company}</Detail>
          ) : null}
          {row.profile.experienceLevel ? (
            <Detail term={t("experience")}>
              {row.profile.experienceLevel}
            </Detail>
          ) : null}
          {row.profile.skills.length > 0 ? (
            <Detail term={t("skills")}>{row.profile.skills.join(", ")}</Detail>
          ) : null}
          {row.profile.interests.length > 0 ? (
            <Detail term={t("interests")}>
              {row.profile.interests.join(", ")}
            </Detail>
          ) : null}
          {(
            [
              ["LinkedIn", row.profile.linkedinUrl],
              ["GitHub", row.profile.githubUrl],
              [t("website"), row.profile.websiteUrl],
            ] as const
          ).map(([label, url]) =>
            url ? (
              <Detail key={label} term={label}>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="break-all hover:underline"
                >
                  {url}
                </a>
              </Detail>
            ) : null,
          )}
        </dl>
      </details>
    ) : (
      <p className="text-muted-foreground mt-2 text-xs">
        {t("profilePrivate")}
      </p>
    )
  ) : null;

  return (
    <li className="px-4 py-3">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <div className="min-w-0">
          <p className="font-medium">{row.displayName}</p>
          {row.email ? (
            <a
              href={`mailto:${row.email}`}
              className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 text-sm break-all hover:underline"
            >
              <Mail aria-hidden="true" className="size-3.5 shrink-0" />
              {row.email}
            </a>
          ) : (
            <p className="text-muted-foreground text-sm">{t("notShared")}</p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            {t(`sources.${registrationSource(row.registrationSource)}`)}
          </Badge>
          {redesign && row.status === "attended" && row.checkedInAt ? null : (
            <Badge variant={redesign ? "outline" : STATUS_BADGE[row.status]}>
              {t(`status.${row.status}`)}
              {row.waitlistPosition !== null ? ` #${row.waitlistPosition}` : ""}
            </Badge>
          )}
          <span className="text-muted-foreground font-mono text-xs tabular-nums">
            {registeredAt}
          </span>
          {row.status === "registered" || row.status === "attended" ? (
            <CheckInControl
              registrationId={row.registrationId}
              eventId={eventId}
              checkedInAt={row.checkedInAt}
            />
          ) : null}
        </div>
      </div>

      {!redesign ? metadata : null}

      {row.answers.length > 0 ? (
        // The organizer asked these to plan the event, so they are open,
        // not folded away like the profile.
        <dl className="mt-3 space-y-2 text-sm">
          {row.answers.map((answer) => (
            <div key={answer.questionId}>
              <dt className="text-muted-foreground text-xs">
                {answer.question}
              </dt>
              <dd dir="auto" className="break-words whitespace-pre-line">
                {Array.isArray(answer.value)
                  ? answer.value.join(", ")
                  : answer.value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {redesign ? (
        <details className="mt-1 text-sm">
          <summary className="text-muted-foreground hover:text-foreground w-fit cursor-pointer rounded underline-offset-4 hover:underline">
            {tr("registrationDetails")}
          </summary>
          {metadata}
          {profile}
        </details>
      ) : (
        profile
      )}
    </li>
  );
}

function Detail({
  term,
  children,
}: {
  term: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <dt className="text-muted-foreground">{term}</dt>
      <dd className="min-w-0">{children}</dd>
    </>
  );
}

/**
 * Check-in at the door (#369): "Check in" for a registered member;
 * "Checked in 18:04" with Undo once they are in. The list refreshes from
 * the server after each change, so counts and views stay true.
 */
function CheckInControl({
  registrationId,
  eventId,
  checkedInAt,
}: {
  registrationId: string;
  eventId: number;
  checkedInAt: Date | string | null;
}) {
  const t = useTranslations("events.attendeeList");
  const locale = useLocale();
  const utils = api.useUtils();
  const setCheckedIn = api.events.setCheckedIn.useMutation({
    onSuccess: () => void utils.events.attendees.invalidate({ eventId }),
    onError: () => toast.error(t("checkInError")),
  });

  if (!checkedInAt) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={setCheckedIn.isPending}
        onClick={() => setCheckedIn.mutate({ registrationId, checkedIn: true })}
      >
        <UserCheck aria-hidden="true" />
        {t("checkIn")}
      </Button>
    );
  }

  const time = new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(
    new Date(checkedInAt),
  );
  return (
    <span className="inline-flex items-center gap-1">
      <span className="text-success inline-flex items-center gap-1 text-sm">
        <Check aria-hidden="true" className="size-4" />
        {t("checkedInAt", { time })}
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        disabled={setCheckedIn.isPending}
        onClick={() =>
          setCheckedIn.mutate({ registrationId, checkedIn: false })
        }
      >
        {t("undoCheckIn")}
      </Button>
    </span>
  );
}
