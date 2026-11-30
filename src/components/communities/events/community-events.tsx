"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { CalendarDays, Plus } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { toast } from "sonner";
import { api } from "@/trpc/react";
import { authClient } from "@/server/better-auth/client";
import { useConfirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { SectionLabel } from "@/components/ui/section-label";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { CreateHackathonDialog } from "@/components/hackathon/create-hackathon-dialog";
import { PendingEventConflictBadge } from "@/components/events/pending-event-conflict-badge";
import { cn } from "@/lib/utils";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { EventAgendaRow } from "@/components/events/rows/event-agenda-row";
import { TimetableRow } from "@/components/events/rows/timetable-row";
import { CompactEventRow } from "@/components/events/rows/compact-event-row";
import { useEventRowLabels } from "@/components/events/rows/use-event-row-labels";
import {
  presentEventRows,
  type EventRow,
} from "@/components/events/rows/event-rows";
import {
  manageHackathonHref,
  splitCommunityEvents,
  toCommunityEventRowInput,
  type CommunityEventContext,
  type CommunityEventItem,
  type CommunityEventView,
} from "./community-event-rows";
import {
  CancelEventButton,
  EditEventButton,
  EventStatusNote,
  ManageHackathonLink,
  ResubmitEventButton,
  editEventHref,
  ReviewButtons,
  RowActions,
  hasStatusNote,
} from "./community-event-actions";
import {
  AttendeesLink,
  EventOrganizerControl,
  attendeesHref,
} from "./event-organizer-control";

/**
 * A community's events. Everyone sees the schedule: what is coming up as a
 * timetable (the true next event carries the `* NEXT UP` pin) and what
 * already took place as compact rows. Members can submit events and follow
 * their own submissions; moderators review the pending queue; owners and
 * admins create, edit and cancel events and create hackathons.
 *
 * Every row is the shared event row (same dates in the event's own zone,
 * same place words, EN/NL). Organiser controls and status notes plug into
 * the row's `actions` and `status` slots; they never fork the row.
 */
export function CommunityEvents({
  slug,
  now,
}: {
  slug: string;
  /** "Now" for splitting upcoming from past; tests pin it. */
  now?: Date;
}) {
  const t = useTranslations("events");
  const redesign = isOpenCommunitiesEnabled();
  const tr = useTranslations("redesign.events");
  const ScheduleRow = redesign ? EventAgendaRow : TimetableRow;
  const confirm = useConfirm();
  const locale = useLocale();
  const labels = useEventRowLabels();
  const { data: session } = authClient.useSession();

  const [view, setView] = useState<CommunityEventView>("published");

  const { data: myCommunities } = api.communities.getMyCommunities.useQuery(
    undefined,
    { enabled: !!session?.user },
  );
  const myMembership = myCommunities?.find((c) => c.slug === slug);
  const isActiveMember = myMembership?.status === "active";
  const isAdminOrOwner =
    isActiveMember &&
    (myMembership.role === "owner" || myMembership.role === "admin");
  const canModerate =
    isAdminOrOwner || (isActiveMember && myMembership.role === "moderator");

  useEffect(() => {
    if (!canModerate && view === "pending") setView("published");
    if (!isActiveMember && view === "mine") setView("published");
  }, [canModerate, isActiveMember, view]);

  const published = api.events.getCommunityEvents.useQuery({
    communitySlug: slug,
  });
  // Supplementary: while it loads or if it fails, rows simply show no
  // organizer line (the page's own controls still work).
  const organizers = api.events.communityEventOrganizers.useQuery(
    { communitySlug: slug },
    { enabled: isAdminOrOwner },
  );
  const organizerByEvent = new Map(
    (organizers.data ?? []).map((o) => [o.eventId, o]),
  );
  const pending = api.events.getPendingCommunityEvents.useQuery(
    { communitySlug: slug },
    { enabled: canModerate },
  );
  const mine = api.events.getMyEventSubmissions.useQuery(
    { communitySlug: slug },
    { enabled: isActiveMember && !!session?.user },
  );

  const utils = api.useUtils();
  const cancelMutation = api.events.cancelEvent.useMutation({
    onSuccess: () => {
      toast.success(t("eventCancelled"));
      void utils.events.getCommunityEvents.invalidate();
    },
    // A translated message, never the raw server text (the server refuses,
    // for example, an event that already took place).
    onError: () => toast.error(t("eventCancelError")),
  });
  const approveMutation = api.events.approveEvent.useMutation({
    onSuccess: () => {
      toast.success(t("eventApproved"));
      void utils.events.getPendingCommunityEvents.invalidate();
      void utils.events.getCommunityEvents.invalidate();
      // A moderator can be the submitter too: keep "My submissions" true.
      void utils.events.getMyEventSubmissions.invalidate();
    },
    onError: () => toast.error(t("eventApproveError")),
  });
  const rejectMutation = api.events.rejectEvent.useMutation({
    onSuccess: () => {
      toast.success(t("eventRejected"));
      void utils.events.getPendingCommunityEvents.invalidate();
      void utils.events.getMyEventSubmissions.invalidate();
    },
    onError: () => toast.error(t("eventRejectError")),
  });
  const reviewing = approveMutation.isPending || rejectMutation.isPending;

  async function cancelEvent(eventId: number) {
    const ok = await confirm({
      description: t("cancelEventConfirm"),
      destructive: true,
    });
    if (ok) cancelMutation.mutate({ eventId, communitySlug: slug });
  }

  async function rejectEvent(eventId: number) {
    // Rejection lands on a real submitter, so a mis-click must not fire
    // silently — same treatment as cancelling.
    const ok = await confirm({
      description: t("rejectEventConfirm"),
      destructive: true,
    });
    if (ok) rejectMutation.mutate({ eventId, communitySlug: slug });
  }

  /**
   * Shared rows for one list, each paired with the event it came from (the
   * list's own type, so queue rows keep their audience). The presenter
   * runs per event, so the pair can never drift out of step.
   */
  function rowsFor<T extends CommunityEventItem>(
    events: readonly T[],
    listView: CommunityEventView,
  ): { event: T; row: EventRow }[] {
    const context: CommunityEventContext = {
      communitySlug: slug,
      view: listView,
      isAdminOrOwner,
    };
    return events.flatMap((event) =>
      presentEventRows([toCommunityEventRowInput(event, context)], {
        locale,
        labels,
        now,
      }).map((row) => ({ event, row })),
    );
  }

  /**
   * Owner/admin controls on the published list (published events only, so
   * no cancelled or draft rows reach here). A past event can still be
   * corrected (Edit, Manage) but not cancelled: it already took place, and
   * the server refuses that too.
   */
  function publishedActions(
    event: CommunityEventItem,
    { past }: { past: boolean },
  ): ReactNode {
    if (!isAdminOrOwner || event.source === "luma") return null;
    const id = event.id as number;
    const organizer = organizerByEvent.get(id);
    return (
      // Up to five controls: a line of their own, so the title keeps its width.
      <RowActions
        placement="below"
        className={redesign ? undefined : "sm:-mt-3 sm:pb-4 sm:pl-[10.375rem]"}
      >
        {organizer ? (
          <EventOrganizerControl eventId={id} info={organizer} />
        ) : null}
        {session?.user?.id &&
        organizer?.organizer?.userId === session.user.id &&
        event.slug ? (
          <AttendeesLink href={attendeesHref(slug, event.slug)} />
        ) : null}
        {event.type === "hackathon" && event.slug ? (
          <ManageHackathonLink href={manageHackathonHref(slug, event.slug)} />
        ) : null}
        {event.slug ? (
          <EditEventButton href={editEventHref(slug, event.slug)} />
        ) : null}
        {past ? null : (
          <CancelEventButton onCancel={() => void cancelEvent(id)} />
        )}
      </RowActions>
    );
  }

  const views: { value: CommunityEventView; label: ReactNode }[] = [
    { value: "published", label: t("tabEvents") },
  ];
  if (canModerate) {
    const count = pending.data?.length ?? 0;
    views.push({
      value: "pending",
      label: (
        <>
          {t("tabPending")}
          {/* Warning, not orange: "waiting for review" is a status, and
              Signal Orange stays on the screen's one primary action. */}
          {count > 0 ? " " : null}
          {count > 0 ? (
            <span className="bg-warning text-warning-foreground inline-flex min-w-4 items-center justify-center rounded-full px-1 font-mono text-xs leading-4 tabular-nums">
              {count}
            </span>
          ) : null}
        </>
      ),
    });
  }
  if (isActiveMember) {
    views.push({ value: "mine", label: t("tabMySubmissions") });
  }

  return (
    <div>
      {redesign ? (
        <header className="mb-6 flex items-start gap-3 sm:mb-8 sm:gap-4">
          <span className="border-border bg-secondary/45 grid size-11 shrink-0 place-items-center rounded-md border sm:size-13">
            <CalendarDays aria-hidden="true" className="size-5 sm:size-6" />
          </span>
          <div>
            <h1 className="font-community-heading text-3xl leading-none font-semibold tracking-tight sm:text-4xl">
              {tr("title")}
            </h1>
            <p className="text-muted-foreground mt-2 text-sm">
              {tr("communityLead")}
            </p>
          </div>
        </header>
      ) : null}
      {views.length > 1 || isActiveMember ? (
        <div
          className={cn(
            "mb-8 flex flex-wrap items-center justify-between gap-3",
            redesign &&
              "border-b pb-4 max-sm:[&_a]:min-h-11 max-sm:[&_button]:min-h-11",
          )}
        >
          {views.length > 1 ? (
            // Long Dutch labels scroll on a phone instead of pushing the
            // page sideways. The padding (with a matching negative margin)
            // leaves room for the 3px focus ring inside the scroll box.
            <div className="max-w-full max-sm:-m-1 max-sm:overflow-x-auto max-sm:p-1">
              <SegmentedControl
                aria-label={t("listsLabel")}
                className={redesign ? "max-sm:h-12" : undefined}
                options={views}
                value={view}
                onValueChange={setView}
              />
            </div>
          ) : (
            <span />
          )}
          <div className="flex flex-wrap items-center gap-2">
            {isAdminOrOwner ? (
              <CreateHackathonDialog communitySlug={slug} />
            ) : null}
            {isActiveMember ? (
              <Button asChild>
                <Link href={`/communities/${slug}/events/new`}>
                  <Plus aria-hidden="true" />
                  {/* Only an owner/admin publishes directly; everyone else,
                      moderators included, submits for approval. */}
                  {isAdminOrOwner ? t("createEvent") : t("submitEvent")}
                </Link>
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      {view === "published" ? (
        <ListState
          query={published}
          skeletonRows={3}
          render={(events) => {
            const { upcoming, past } = splitCommunityEvents(events, now);
            if (upcoming.length === 0 && past.length === 0) {
              return (
                <EmptyNote>
                  {t("noEvents")}
                  {redesign ? (
                    <BrowseEventsLink label={tr("browseUpcoming")} />
                  ) : null}
                </EmptyNote>
              );
            }
            return (
              <>
                <section aria-labelledby="community-upcoming-events">
                  <SectionLabel id="community-upcoming-events" className="pb-4">
                    {redesign ? tr("upcoming") : t("title")}
                  </SectionLabel>
                  {upcoming.length === 0 ? (
                    <EmptyNote>
                      {t("noEvents")}
                      {redesign ? (
                        <BrowseEventsLink label={tr("browseUpcoming")} />
                      ) : null}
                    </EmptyNote>
                  ) : (
                    <ol className="divide-border border-border divide-y border-b">
                      {rowsFor(upcoming, "published").map(
                        ({ event, row }, index) => (
                          <li key={row.key}>
                            <ScheduleRow
                              row={row}
                              isNext={index === 0}
                              nextLabel={t("nextUp")}
                              // Members see the orange Create/Submit
                              // button; the marker then stays ink.
                              nextTone={isActiveMember ? "ink" : "accent"}
                              actions={publishedActions(event, {
                                past: false,
                              })}
                            />
                          </li>
                        ),
                      )}
                    </ol>
                  )}
                </section>
                {past.length > 0 ? (
                  <section
                    aria-labelledby="community-past-events"
                    className="@container mt-12"
                  >
                    <SectionLabel id="community-past-events" className="pb-4">
                      {t("pastSection")}
                    </SectionLabel>
                    <ol
                      className={cn(
                        "grid gap-x-8",
                        !redesign && "@xl:grid-cols-2 @4xl:grid-cols-3",
                      )}
                    >
                      {rowsFor(past, "published").map(({ event, row }) => (
                        <li
                          key={row.key}
                          className="border-border min-w-0 border-b"
                        >
                          {redesign ? (
                            <EventAgendaRow
                              row={row}
                              actions={publishedActions(event, { past: true })}
                            />
                          ) : (
                            <CompactEventRow
                              row={row}
                              where={[...row.placeParts, row.kind.label].join(
                                " · ",
                              )}
                              actions={publishedActions(event, { past: true })}
                            />
                          )}
                        </li>
                      ))}
                    </ol>
                  </section>
                ) : null}
              </>
            );
          }}
        />
      ) : null}

      {/* The pending queue and "my submissions" are the section the person
          chose, not supplementary widgets: a failed load shows as an error
          (No-Silent-Failure), or a blank pane reads as "queue clear". Both
          keep the server's order (oldest submission first). */}
      {view === "pending" && canModerate ? (
        <ListState
          query={pending}
          skeletonRows={2}
          render={(events) =>
            events.length === 0 ? (
              <EmptyNote>{t("noEventsPendingApproval")}</EmptyNote>
            ) : (
              <ol className="divide-border border-border divide-y border-y">
                {rowsFor(events, "pending").map(({ event, row }) => {
                  return (
                    <li key={row.key}>
                      <ScheduleRow
                        row={row}
                        actions={
                          <>
                            {/* Fresh conflict check (#208): its chip joins
                                the controls, its expansion takes a full
                                line under the row. */}
                            <PendingEventConflictBadge
                              event={{
                                id: event.id,
                                date: event.date,
                                startTime: event.startTime,
                                endTime: event.endTime,
                                timezone: event.timezone,
                                format: event.format,
                                city: event.city,
                                audience: event.audience,
                              }}
                            />
                            <RowActions className="sm:order-6">
                              {/* Queue rows never link (#214), so a draft
                                  hackathon's manage page needs its own
                                  control. */}
                              {event.type === "hackathon" &&
                              event.slug &&
                              isAdminOrOwner ? (
                                <ManageHackathonLink
                                  href={manageHackathonHref(slug, event.slug)}
                                />
                              ) : null}
                              <ReviewButtons
                                busy={reviewing}
                                onApprove={() =>
                                  approveMutation.mutate({
                                    eventId: event.id,
                                    communitySlug: slug,
                                  })
                                }
                                onReject={() => void rejectEvent(event.id)}
                              />
                            </RowActions>
                          </>
                        }
                      />
                    </li>
                  );
                })}
              </ol>
            )
          }
        />
      ) : null}

      {view === "mine" && isActiveMember ? (
        <ListState
          query={mine}
          skeletonRows={2}
          render={(events) =>
            events.length === 0 ? (
              <EmptyNote>{t("noSubmissionsYet")}</EmptyNote>
            ) : (
              <ol className="divide-border border-border divide-y border-y">
                {rowsFor(events, "mine").map(({ event, row }) => (
                  <li key={row.key}>
                    <ScheduleRow
                      row={row}
                      status={
                        hasStatusNote(event.status) ? (
                          <EventStatusNote status={event.status} />
                        ) : undefined
                      }
                      actions={
                        event.status === "rejected" && event.slug ? (
                          <RowActions className="sm:order-6">
                            <ResubmitEventButton
                              href={`${editEventHref(slug, event.slug)}?resubmit=1`}
                            />
                          </RowActions>
                        ) : undefined
                      }
                    />
                  </li>
                ))}
              </ol>
            )
          }
        />
      ) : null}
    </div>
  );
}

/** Loading → skeleton rows, error → retry, data → the list. */
function ListState<T>({
  query,
  skeletonRows,
  render,
}: {
  query: {
    data: T[] | undefined;
    isLoading: boolean;
    isError: boolean;
    refetch: () => unknown;
  };
  skeletonRows: number;
  render: (data: T[]) => ReactNode;
}) {
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  if (query.isLoading || !query.data) {
    return (
      <div className="space-y-3" aria-hidden="true">
        {Array.from({ length: skeletonRows }, (_, n) => (
          <Skeleton key={n} className="h-20 rounded-md" />
        ))}
      </div>
    );
  }
  return <>{render(query.data)}</>;
}

function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="text-muted-foreground mt-6 text-base leading-relaxed">
      {children}
    </p>
  );
}

function BrowseEventsLink({ label }: { label: string }) {
  return (
    <Button
      asChild
      variant="outline"
      className="mt-3 flex w-fit max-sm:min-h-11"
    >
      <Link href="/events">{label}</Link>
    </Button>
  );
}
