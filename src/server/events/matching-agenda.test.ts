import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  eventMatchingAgendas,
  communityMemberships,
  communityConnectionTypes,
  communityMatchingProfiles,
  communityMatchDismissals,
  notifications,
} from "@/server/db/schema";
import {
  myMatchingAgenda,
  saveMatchingAgenda,
  saveMatchingAgendaInput,
} from "./matching-agenda";

const { findByID } = vi.hoisted(() => ({ findByID: vi.fn() }));
vi.mock("@/server/payload", () => ({
  getPayloadClient: async () => ({ findByID }),
}));
const event = {
  id: 1,
  title: "Meet",
  slug: "meet",
  communityId: "c",
  date: "2030-12-01",
  endDate: null,
  startTime: "15:00",
  endTime: "16:00",
  timezone: "UTC",
  status: "published",
};
const booking = {
  userIdA: "a",
  userIdB: "b",
  start: Date.parse("2030-12-01T15:00Z"),
  end: Date.parse("2030-12-01T15:10Z"),
};
const program = [
  { title: "Talk", start: booking.end, end: booking.end + 600000 },
];
const attendees = ["a", "b", "c"].map((userId) => ({
  userId,
  name: userId.toUpperCase(),
  optedIn: true,
}));
type Snapshot = typeof eventMatchingAgendas.$inferSelect;
const prior: Snapshot = {
  eventId: 1,
  eventWindow: { start: booking.start, end: booking.start + 3600000 },
  enabled: true,
  meetingMinutes: 10,
  attendeeIds: ["a", "b", "c"],
  program,
  meetings: [booking],
};
const input = saveMatchingAgendaInput.parse({
  eventId: 1,
  attendeeIds: [],
  program: [],
  enabled: false,
});

function storage(snapshot: Snapshot | null = prior) {
  const saved = {
    snapshot,
    notices: [] as unknown[],
    members: attendees,
    locked: [event],
    exclusions: [] as { pairKey: string }[],
  };
  const tx = {
    execute: () => Promise.resolve({ rows: saved.locked }),
    select: () => ({
      from: (table: unknown) => {
        const results = () => {
          if (table === eventMatchingAgendas)
            return saved.snapshot ? [saved.snapshot] : [];
          if (table === communityMemberships) return saved.members;
          if (table === communityMatchingProfiles)
            return saved.members.map((member) => ({
              ...member,
              meeting: "either",
              city: "",
              languages: [],
              answers: {
                type: { interests: ["coffee"], seeking: [], offering: [] },
              },
            }));
          if (table === communityConnectionTypes)
            return [
              { id: "type", active: true, mode: "shared", topics: ["coffee"] },
            ];
          if (table === communityMatchDismissals) return saved.exclusions;
          return [];
        };
        const chain = {
          innerJoin: () => chain,
          leftJoin: () => chain,
          where: () => chain,
          orderBy: () => chain,
          $dynamic: () => chain,
          then: (resolve: (rows: unknown[]) => unknown) => resolve(results()),
        };
        return chain;
      },
    }),
    insert: (table: unknown) => ({
      values: (values: Snapshot | unknown[]) => {
        if (table === notifications) {
          saved.notices.push(...(values as unknown[]));
          return Promise.resolve();
        }
        return {
          onConflictDoUpdate: () => {
            saved.snapshot = values as Snapshot;
          },
        };
      },
    }),
  };
  const db = {
    ...tx,
    query: { communities: { findFirst: async () => ({ id: "c" }) } },
    transaction: (fn: (t: typeof tx) => unknown) => fn(tx),
  };
  return { db: db as never, saved };
}

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(booking.start - 60000);
  findByID.mockReset().mockResolvedValue(event);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("event matching agenda access and persistence", () => {
  it("requires the current organizer in their active community before writing", async () => {
    const { saved, db } = storage();
    saved.locked = [];
    await expect(saveMatchingAgenda(db, "other", input)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    expect(saved.snapshot).toEqual(prior);
  });
  it("rejects a roster containing a missing or non-community member before scheduling", async () => {
    const { saved, db } = storage();
    saved.members = attendees.slice(0, 1);
    await expect(
      saveMatchingAgenda(db, "org", {
        ...input,
        enabled: true,
        attendeeIds: ["a", "outsider"],
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(saved.snapshot).toEqual(prior);
  });
  it("uses selected members' existing matches, applies dismissals and persists one shared booking", async () => {
    const { db, saved } = storage(null);
    saved.exclusions = [{ pairKey: "a|c" }, { pairKey: "b|c" }];
    await saveMatchingAgenda(db, "org", {
      ...input,
      enabled: true,
      program,
      attendeeIds: ["a", "b", "c"],
    });
    expect(saved.snapshot).toEqual(prior);
    expect(saved.notices).toEqual([]);
    await expect(myMatchingAgenda(db, "b", 1)).resolves.toEqual({
      program,
      meetings: [{ start: booking.start, end: booking.end, partnerName: "A" }],
    });
    await expect(myMatchingAgenda(db, "c", 1)).resolves.toEqual({
      program,
      meetings: [],
    });
  });
  it("writes cancellations for both participants only once when a save is retried", async () => {
    const { saved, db } = storage();
    saved.locked = [{ ...event, timezone: "Europe/Amsterdam" }];
    await saveMatchingAgenda(db, "org", input);
    await saveMatchingAgenda(db, "org", input);
    expect(saved.snapshot?.meetings).toEqual([]);
    expect(saved.notices).toMatchObject([
      {
        userId: "a",
        content: expect.stringContaining("16:00 CET on 2030-12-01"),
        metadata: {
          partnerId: "b",
          reviewPath: "/events/meet#personal-event-agenda",
        },
      },
      { userId: "b", metadata: { partnerId: "a" } },
    ]);
  });
  it("rejects activities outside the event window", async () => {
    const { db, saved } = storage();
    await expect(
      saveMatchingAgenda(db, "org", {
        ...input,
        enabled: true,
        program: [{ ...program[0]!, end: booking.start + 10_000_000 }],
      }),
    ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    expect(saved.snapshot).toEqual(prior);
  });
  it("returns only the caller's meetings, even when other attendees have meetings in that round", async () => {
    const { db } = storage({
      ...prior,
      meetings: [booking, { ...booking, userIdA: "c", userIdB: "d" }],
    });
    await expect(myMatchingAgenda(db, "a", 1)).resolves.toEqual({
      program,
      meetings: [{ start: booking.start, end: booking.end, partnerName: "B" }],
    });
    await expect(myMatchingAgenda(db, "outsider", 1)).resolves.toBeNull();
  });
  it("checks current consent on both sides, keeps the program and excludes departed viewers", async () => {
    const { db, saved } = storage();
    saved.members = attendees.map((m) => ({ ...m, optedIn: m.userId !== "b" }));
    for (const id of ["a", "b"])
      await expect(myMatchingAgenda(db, id, 1)).resolves.toEqual({
        program,
        meetings: [],
      });
    saved.members = [];
    await expect(myMatchingAgenda(db, "a", 1)).resolves.toBeNull();
  });
  it.each(["draft", "cancelled", "rejected"])(
    "hides agendas for %s events",
    async (status) => {
      findByID.mockResolvedValue({ ...event, status });
      await expect(myMatchingAgenda(storage().db, "a", 1)).resolves.toBeNull();
    },
  );
  it("hides Payload drafts with a published event status", async () => {
    findByID.mockResolvedValue({ ...event, _status: "draft" });
    await expect(myMatchingAgenda(storage().db, "a", 1)).resolves.toBeNull();
  });
  it("withholds an agenda from an older event window until it has been rescheduled", async () => {
    findByID.mockResolvedValue({ ...event, date: "2031-12-01" });
    await expect(myMatchingAgenda(storage().db, "a", 1)).resolves.toBeNull();
  });
});
