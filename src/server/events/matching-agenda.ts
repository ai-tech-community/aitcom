import { TABLE_COLORS, type AgendaTable } from "@/lib/events/agenda-tables";
import { TRPCError } from "@trpc/server";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import {
  eventSchemaDates,
  formatInstantInZone,
  DEFAULT_EVENT_TIMEZONE,
  isValidTimeZone,
} from "@/lib/event-time";
import type { Event } from "@/payload-types";
import { findAgendaMatches, matchingPairKey } from "@/lib/communities/matching";
import {
  buildMatchingAgenda,
  type AgendaBooking,
} from "@/lib/events/matching-agenda";
import {
  connectionTypes,
  matchingParticipants,
} from "@/server/communities/matching";
import type { db } from "@/server/db";
import {
  communities,
  communityMatchDismissals,
  communityMatchingProfiles,
  communityMemberships,
  eventMatchingAgendas,
  introductions,
  memberProfiles,
  notifications,
  user,
} from "@/server/db/schema";
import { resolveOrganizerEvent } from "./organizer-attendees";
import { getPayloadClient } from "@/server/payload";

type Database = typeof db;
type Reader = Pick<Database, "select">;
type StoredAgenda = typeof eventMatchingAgendas.$inferSelect;
const normalizedTableLabel = (label: string) =>
  label.normalize("NFKC").trim().toLowerCase();

const tablesInput = z
  .array(
    z.object({
      id: z.string().trim().min(1).max(255),
      label: z.string().trim().min(1).max(255),
      color: z.enum(TABLE_COLORS),
    }),
  )
  .superRefine((tables, ctx) => {
    const ids = new Set<string>();
    const labels = new Set<string>();
    tables.forEach((table, index) => {
      const label = normalizedTableLabel(table.label);
      if (ids.has(table.id))
        ctx.addIssue({
          code: "custom",
          path: [index, "id"],
          message: "Each table needs a unique ID.",
        });
      if (labels.has(label))
        ctx.addIssue({
          code: "custom",
          path: [index, "label"],
          message: "Use a different label for each table.",
        });
      ids.add(table.id);
      labels.add(label);
    });
  });
export const saveMatchingAgendaInput = z.object({
  eventId: z.number().int().positive(),
  enabled: z.boolean().default(true),
  attendeeIds: z.array(z.string().min(1).max(255)),
  meetingMinutes: z.number().int().positive().max(2147483647).default(10),
  tables: tablesInput.optional(),
  program: z.array(
    z.object({
      title: z.string().trim().min(1).max(255),
      location: z.string().trim().max(255).optional(),
      start: z.number().int().safe(),
      end: z.number().int().safe(),
    }),
  ),
});

function eventWindow(
  event: Pick<Event, "date" | "endDate" | "startTime" | "endTime" | "timezone">,
) {
  const dates = eventSchemaDates({
    ...event,
    startTime: event.startTime,
    timezone: isValidTimeZone(event.timezone)
      ? event.timezone
      : DEFAULT_EVENT_TIMEZONE,
  });
  const start = dates && Date.parse(dates.startDate);
  const end = dates?.endDate && Date.parse(dates.endDate);
  if (
    !event.startTime ||
    !event.endTime ||
    typeof start !== "number" ||
    typeof end !== "number" ||
    !(end > start)
  ) {
    return null;
  }
  return { start, end };
}

function staleWindow(
  agenda: StoredAgenda,
  event: Pick<Event, "date" | "endDate" | "startTime" | "endTime" | "timezone">,
) {
  if (!agenda.enabled) return false;
  const current = eventWindow(event);
  return (
    !current ||
    current.start !== agenda.eventWindow?.start ||
    current.end !== agenda.eventWindow.end
  );
}

async function readSnapshot(database: Reader, eventId: number) {
  const [agenda] = await database
    .select()
    .from(eventMatchingAgendas)
    .where(eq(eventMatchingAgendas.eventId, eventId));
  return agenda;
}

function selectedMembers(database: Reader, communityId: string, ids: string[]) {
  return database
    .select({
      userId: user.id,
      name: sql<string>`coalesce(${memberProfiles.displayName}, ${user.name}, 'Member')`,
      optedIn: communityMatchingProfiles.optedIn,
    })
    .from(communityMemberships)
    .innerJoin(user, eq(user.id, communityMemberships.userId))
    .leftJoin(memberProfiles, eq(memberProfiles.userId, user.id))
    .leftJoin(
      communityMatchingProfiles,
      and(
        eq(communityMatchingProfiles.communityId, communityId),
        eq(communityMatchingProfiles.userId, user.id),
      ),
    )
    .where(
      and(
        eq(communityMemberships.communityId, communityId),
        eq(communityMemberships.status, "active"),
        inArray(communityMemberships.userId, ids),
      ),
    );
}

export async function matchingAgendaForEdit(
  database: Database,
  viewerId: string,
  eventId: number,
) {
  const access = await resolveOrganizerEvent(database, viewerId, {
    id: eventId,
  });
  if (!access) return null;
  const agenda = await readSnapshot(database, eventId);
  const members =
    agenda?.enabled && agenda.attendeeIds.length
      ? await selectedMembers(database, access.community.id, agenda.attendeeIds)
      : [];
  return {
    configured: agenda?.enabled ?? false,
    stale: !!agenda && staleWindow(agenda, access.event),
    meetingMinutes: agenda?.meetingMinutes ?? 10,
    attendeeIds: members.map((m) => m.userId),
    attendees: members.map(({ userId, name }) => ({ userId, name })),
    program: agenda?.enabled ? agenda.program : [],
    tables: agenda?.enabled ? agenda.tables : [],
  };
}

function personalAgenda(
  agenda: StoredAgenda,
  viewerId: string,
  members: { userId: string; name: string; optedIn: boolean | null }[],
) {
  const people = new Map(members.map((m) => [m.userId, m]));
  const viewer = people.get(viewerId);
  if (!viewer || !agenda.attendeeIds.includes(viewerId)) return null;
  const meetings = agenda.meetings.flatMap((booking) => {
    const partnerId =
      booking.userIdA === viewerId
        ? booking.userIdB
        : booking.userIdB === viewerId
          ? booking.userIdA
          : null;
    if (!partnerId) return [];
    const partner = people.get(partnerId);
    if (!partner?.optedIn || !viewer.optedIn) return [];
    return [
      {
        start: booking.start,
        end: booking.end,
        partnerName: partner.name,
        table: booking.table ?? null,
      },
    ];
  });
  return { program: agenda.program, meetings };
}

export async function myMatchingAgenda(
  database: Database,
  viewerId: string,
  eventId: number,
) {
  const agenda = await readSnapshot(database, eventId);
  if (!agenda?.attendeeIds.includes(viewerId)) return null;
  const payload = await getPayloadClient();
  const event = await payload.findByID({
    collection: "events",
    id: eventId,
    depth: 0,
    disableErrors: true,
  });
  if (
    !event?.communityId ||
    event.sourceUrl ||
    event._status === "draft" ||
    !["published", "completed"].includes(event.status)
  )
    return null;
  // Event details and the private agenda are saved separately. Never show
  // bookings from a previous event window while the organizer retries.
  if (staleWindow(agenda, event)) return null;
  const community = await database.query.communities.findFirst({
    where: and(
      eq(communities.id, event.communityId),
      isNull(communities.deletedAt),
    ),
    columns: { id: true },
  });
  if (!community) return null;
  const ids = new Set([viewerId]);
  for (const meeting of agenda.meetings) {
    if (meeting.userIdA === viewerId) ids.add(meeting.userIdB);
    if (meeting.userIdB === viewerId) ids.add(meeting.userIdA);
  }
  return personalAgenda(
    agenda,
    viewerId,
    await selectedMembers(database, community.id, [...ids]),
  );
}

async function eligibleMatches(
  database: Reader,
  communityId: string,
  ids: string[],
) {
  if (ids.length < 2) return [];
  const [members, types, previous, dismissals] = await Promise.all([
    matchingParticipants(database, communityId, ids),
    connectionTypes(database, communityId),
    database
      .select({ pairKey: introductions.pairKey })
      .from(introductions)
      .where(eq(introductions.communityId, communityId)),
    database
      .select({ pairKey: communityMatchDismissals.pairKey })
      .from(communityMatchDismissals)
      .where(eq(communityMatchDismissals.communityId, communityId)),
  ]);
  return findAgendaMatches({
    members,
    types,
    excludePairs: new Set([...previous, ...dismissals].map((p) => p.pairKey)),
  });
}

/** A live meeting keeps the directions its attendees are already using. */
function guardOccupiedLabels(
  previous: StoredAgenda | undefined,
  tables: AgendaTable[],
  now: number,
) {
  const configured = new Map(
    tables.map((t) => [normalizedTableLabel(t.label), t.id]),
  );
  for (const meeting of previous?.meetings ?? []) {
    if (meeting.start > now || meeting.end <= now || !meeting.table) continue;
    const occupant = meeting.table;
    const configuredId = configured.get(normalizedTableLabel(occupant.label));
    if (configuredId && configuredId !== occupant.id)
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Table “${occupant.label}” is in use. Choose another label until the meeting ends.`,
      });
  }
}

// Keep a meeting's original directions after it starts, even if the
// organizer subsequently renames, recolors or removes its table.
function attachTableDetails(
  bookings: AgendaBooking[],
  previous: StoredAgenda["meetings"],
  tables: AgendaTable[],
  now: number,
): StoredAgenda["meetings"] {
  const tablesById = new Map(tables.map((t) => [t.id, t]));
  const started = new Map(
    previous
      .filter((b) => b.start <= now && b.table)
      .map((b) => [matchingPairKey(b.userIdA, b.userIdB), b.table]),
  );
  return bookings.map(({ userIdA, userIdB, start, end, tableId }) => {
    const booking = { userIdA, userIdB, start, end };
    const original =
      start <= now ? started.get(matchingPairKey(userIdA, userIdB)) : undefined;
    const table = original ?? (tableId ? tablesById.get(tableId) : undefined);
    return table ? { ...booking, tableId: table.id, table } : booking;
  });
}

function cancellationNotices(
  bookings: AgendaBooking[],
  event: { id: number; title: string; slug: string; timezone: string | null },
  communityId: string,
) {
  const timezone = isValidTimeZone(event.timezone)
    ? event.timezone
    : DEFAULT_EVENT_TIMEZONE;
  return bookings.flatMap((b) => {
    const { date, time, abbreviation } = formatInstantInZone(
      new Date(b.start),
      timezone,
    );
    return [b.userIdA, b.userIdB].map((userId) => ({
      userId,
      communityId,
      type: "event_agenda_cancelled",
      title: "A networking meeting was canceled",
      content: `Your meeting at ${time} ${abbreviation} on ${date} during ${event.title} was canceled. Open the event for your updated schedule.`,
      metadata: {
        eventId: event.id,
        eventSlug: event.slug,
        eventTitle: event.title,
        reviewPath: `/events/${encodeURIComponent(event.slug)}#personal-event-agenda`,
        partnerId: userId === b.userIdA ? b.userIdB : b.userIdA,
        start: b.start,
      },
    }));
  });
}

export async function saveMatchingAgenda(
  database: Database,
  viewerId: string,
  input: z.infer<typeof saveMatchingAgendaInput>,
) {
  return database.transaction(async (tx) => {
    // This lock also covers the first save (before an agenda exists), event
    // deletion and organizer handover. Recheck access against the locked row.
    const locked = await tx.execute<{
      id: number;
      title: string;
      slug: string;
      communityId: string;
      date: string;
      endDate: string | null;
      startTime: string | null;
      endTime: string | null;
      timezone: string | null;
    }>(sql`
      SELECT e.id,e.slug,e.community_id AS "communityId",
        coalesce((
          SELECT l.title FROM public.events_locales l
          WHERE l._parent_id=e.id AND l.title IS NOT NULL
          ORDER BY (l._locale='en') DESC, l._locale LIMIT 1
        ),e.slug) AS title,
        to_char(e.date AT TIME ZONE 'UTC','YYYY-MM-DD') AS date,
        to_char(e.end_date AT TIME ZONE 'UTC','YYYY-MM-DD') AS "endDate",
        e.start_time AS "startTime",e.end_time AS "endTime",e.timezone
      FROM public.events e
      JOIN app.community c ON c.id=e.community_id AND c.deleted_at IS NULL
      JOIN app.community_membership m ON m.community_id=c.id AND m.user_id=e.organizer_id AND m.status='active'
      WHERE e.id=${input.eventId} AND e.organizer_id=${viewerId} AND coalesce(e.source_url,'')=''
      FOR UPDATE OF e FOR SHARE OF m,c
    `);
    const event = locked.rows[0];
    if (!event) throw new TRPCError({ code: "NOT_FOUND" });
    const communityId = event.communityId;
    const previous = await readSnapshot(tx, input.eventId);
    const now = Date.now();
    const tables = input.enabled
      ? (input.tables ?? previous?.tables ?? [])
      : [];
    guardOccupiedLabels(previous, tables, now);
    const ids = input.enabled ? [...new Set(input.attendeeIds)].sort() : [];
    const members = ids.length
      ? await selectedMembers(tx, communityId, ids)
      : [];
    if (members.length !== ids.length)
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Select active members of this community.",
      });
    const program = input.enabled
      ? [...input.program].sort((a, b) => a.start - b.start || a.end - b.end)
      : [];
    // Older editors omit the tables field and know nothing about activity
    // locations. Keep directions for blocks those clients left untouched.
    if (input.tables === undefined && previous) {
      const activityKey = (block: {
        title: string;
        start: number;
        end: number;
      }) => JSON.stringify([block.title, block.start, block.end]);
      const locations = new Map(
        previous.program.map((b) => [activityKey(b), b.location]),
      );
      for (const [index, block] of program.entries()) {
        const location = locations.get(activityKey(block));
        if (block.location === undefined && location)
          program[index] = { ...block, location };
      }
    }
    let bookings: AgendaBooking[], canceled: AgendaBooking[];
    const window = input.enabled ? eventWindow(event) : null;
    if (input.enabled) {
      if (!window)
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Set the event start and end times before scheduling meetings.",
        });
      if (
        program.some(
          (b) =>
            b.start < window.start || b.end > window.end || b.end <= b.start,
        )
      ) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Program activities must start and end inside the event.",
        });
      }
      ({ bookings, canceled } = buildMatchingAgenda({
        ...window,
        program,
        meetingMinutes: input.meetingMinutes,
        matches: await eligibleMatches(tx, communityId, ids),
        previous: previous?.meetings,
        tableIds: tables.map((t) => t.id),
        now,
      }));
    } else {
      bookings = previous?.meetings.filter((b) => b.start <= now) ?? [];
      canceled = previous?.meetings.filter((b) => b.start > now) ?? [];
    }
    const attendeeIds = input.enabled
      ? ids
      : [...new Set(bookings.flatMap((b) => [b.userIdA, b.userIdB]))];
    const snapshot = {
      enabled: input.enabled,
      eventWindow: window,
      meetingMinutes: input.meetingMinutes,
      attendeeIds,
      program,
      tables,
      meetings: attachTableDetails(
        bookings,
        previous?.meetings ?? [],
        tables,
        now,
      ),
    };
    await tx
      .insert(eventMatchingAgendas)
      .values({ eventId: input.eventId, ...snapshot })
      .onConflictDoUpdate({
        target: eventMatchingAgendas.eventId,
        set: snapshot,
      });
    if (canceled.length)
      await tx
        .insert(notifications)
        .values(cancellationNotices(canceled, event, communityId));
    return { ok: true };
  });
}
