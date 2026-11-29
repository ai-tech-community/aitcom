// The CSV download (ADR-0038): guests get 401, anyone but the organizer
// 404, the organizer the view they asked for, with headers in their
// language (the real message catalogue and translator) and caching
// switched off for personal data.
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  redesign: false,
  session: null as null | { user: { id: string } },
  read: vi.fn(),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => m.redesign,
}));
vi.mock("@/server/db", () => ({ db: { fake: true } }));
vi.mock("@/server/better-auth/server", () => ({
  getSession: async () => m.session,
}));
vi.mock("@/server/events/organizer-attendees", () => ({
  readAttendeesForOrganizer: m.read,
}));
const { GET } = await import("./route");

function row(overrides: Record<string, unknown>) {
  return {
    registrationId: "r1",
    firstName: "Ada",
    lastName: "Lovelace",
    displayName: "Ada Lovelace",
    email: "ada@example.com",
    detailsShared: true,
    status: "registered",
    registeredAt: new Date("2026-10-01T10:05:00Z"),
    waitlistPosition: null,
    paymentStatus: null,
    communityMemberSince: null,
    pastEventsAttended: 0,
    profile: null,
    answers: [],
    checkedInAt: null,
    ...overrides,
  };
}

const DATA = {
  event: { id: 7, slug: "builders-night", timezone: "Europe/Amsterdam" },
  community: { slug: "builders", name: "Builders" },
  counts: {},
  rows: [
    row({}),
    row({
      registrationId: "r2",
      displayName: "Grace Hopper",
      status: "waitlisted",
      waitlistPosition: 1,
    }),
    row({
      registrationId: "r3",
      displayName: "Carl Cancel",
      status: "cancelled",
    }),
  ],
};

const DATA_WITH_CHECK_IN = {
  ...DATA,
  rows: [
    ...DATA.rows,
    row({
      registrationId: "r4",
      displayName: "Katherine Johnson",
      status: "attended",
      checkedInAt: new Date("2026-10-02T09:00:00Z"),
    }),
  ],
};

function get(query = "") {
  return GET(
    new Request(
      `https://app.test/api/events/builders-night/attendees.csv${query}`,
    ),
    { params: Promise.resolve({ slug: "builders-night" }) },
  );
}

async function lines(res: Response) {
  return (await res.text()).replace(/^﻿/, "").trimEnd().split("\r\n");
}

beforeEach(() => {
  m.redesign = false;
  m.session = { user: { id: "org-1" } };
  m.read.mockReset();
  m.read.mockResolvedValue(DATA);
});

describe("GET /api/events/[slug]/attendees.csv", () => {
  it("asks guests to sign in and reads nothing", async () => {
    m.session = null;
    const res = await get();
    expect(res.status).toBe(401);
    expect(m.read).not.toHaveBeenCalled();
  });

  it("is not found for anyone but the organizer", async () => {
    m.read.mockResolvedValue(null);
    const res = await get();
    expect(res.status).toBe(404);
    expect(m.read).toHaveBeenCalledWith({ fake: true }, "org-1", {
      slug: "builders-night",
    });
  });

  it("gives the organizer everyone still coming, as a private download", async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get("Content-Type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("Content-Disposition")).toBe(
      'attachment; filename="builders-night-attendees.csv"',
    );
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    const [header, ...rest] = await lines(res);
    expect(header).toContain("Registered at (Europe/Amsterdam)");
    expect(rest.map((l) => l.split(",")[0])).toEqual([
      "Ada Lovelace",
      "Grace Hopper",
    ]);
  });

  it("downloads the view asked for", async () => {
    const res = await get("?view=cancelled");
    expect(res.headers.get("Content-Disposition")).toContain(
      "builders-night-attendees-cancelled.csv",
    );
    const [, ...rest] = await lines(res);
    expect(rest).toHaveLength(1);
    expect(rest[0]).toMatch(/^Carl Cancel,.*,Cancelled,/);
  });

  it.each([false, true])(
    "exports only registrations awaiting check-in with redesign=%s",
    async (redesign) => {
      m.redesign = redesign;
      m.read.mockResolvedValue(DATA_WITH_CHECK_IN);

      const res = await get("?view=notCheckedIn");

      expect(res.status).toBe(200);
      expect(res.headers.get("Content-Disposition")).toBe(
        'attachment; filename="builders-night-attendees-notCheckedIn.csv"',
      );
      const [, ...registrations] = await lines(res);
      expect(registrations.map((value) => value.split(",")[0])).toEqual([
        "Ada Lovelace",
      ]);
    },
  );

  it("writes Dutch headers and statuses when asked", async () => {
    const [header, ada] = await lines(await get("?locale=nl"));
    expect(header).toMatch(
      /^Naam,Voornaam,Achternaam,E-mail,Status,Aangemeld op \(Europe\/Amsterdam\)/,
    );
    expect(ada).toContain(",Aangemeld,");
  });

  it("writes French headers and statuses when asked", async () => {
    const [header, ada] = await lines(await get("?locale=fr"));
    expect(header).toMatch(
      /^Nom,Prénom,Nom,E-mail,Statut,Inscription le \(Europe\/Amsterdam\)/,
    );
    expect(ada).toContain(",Inscrit,");
  });

  it("falls back to English and the default view for unknown values", async () => {
    const res = await get("?locale=de&view=everything");
    expect(res.headers.get("Content-Disposition")).toContain(
      '"builders-night-attendees.csv"',
    );
    const [header] = await lines(res);
    expect(header).toMatch(/^Name,First name/);
  });
});

it("exports only the chosen source and search, with a translated source column", async () => {
  m.session = { user: { id: "organizer" } };
  m.read.mockResolvedValue({
    ...DATA,
    rows: [
      row({ registrationSource: "luma" }),
      row({ displayName: "Grace Hopper", registrationSource: "meetup" }),
    ],
  });
  const response = await get("?source=luma&search=Ada&locale=en");
  const output = await lines(response);
  expect(output).toHaveLength(2);
  expect(output[0]).toContain("Registration source");
  expect(output[1]).toContain("Ada Lovelace");
  expect(output[1]).toMatch(/,Luma$/);
});

it("matches the redesigned Active and Registered views in CSV downloads", async () => {
  m.read.mockResolvedValue(DATA_WITH_CHECK_IN);
  const [, ...legacyRows] = await lines(await get("?view=registered"));
  expect(legacyRows.map((value) => value.split(",")[0])).toEqual([
    "Ada Lovelace",
  ]);

  m.redesign = true;
  const [, ...activeRows] = await lines(await get("?view=active"));
  expect(activeRows.map((value) => value.split(",")[0])).toEqual([
    "Ada Lovelace",
    "Grace Hopper",
    "Katherine Johnson",
  ]);
  const [, ...redesignedRows] = await lines(await get("?view=registered"));
  expect(redesignedRows.map((value) => value.split(",")[0])).toEqual([
    "Ada Lovelace",
    "Katherine Johnson",
  ]);
});
