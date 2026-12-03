// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL ??=
  "postgresql://placeholder:placeholder@127.0.0.1:1/placeholder";

const find = vi.fn();
const hiddenEventCommunityIds = vi.fn();
const loadStartupDirectory = vi.fn();
const loadApprovedPublicStartupBySlug = vi.fn();
const loadDirectorySnapshot = vi.fn();
const loadPublicStartupRoles = vi.fn();
const loadPublicStartupRoleMatches = vi.fn();
const loadPublicStartupRoleBySlug = vi.fn();

vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/payload", () => ({
  getPayloadClient: () => Promise.resolve({ find }),
}));
vi.mock("@/server/events/public-event-access", () => ({
  hiddenEventCommunityIds: (...args: unknown[]): unknown =>
    hiddenEventCommunityIds(...args),
}));
vi.mock("@/server/communities/directory-queries", () => ({
  loadDirectorySnapshot: (...args: unknown[]): unknown =>
    loadDirectorySnapshot(...args),
}));
vi.mock("@/server/startups/queries", () => ({
  loadStartupDirectory: (...args: unknown[]): unknown =>
    loadStartupDirectory(...args),
  loadApprovedPublicStartupBySlug: (...args: unknown[]): unknown =>
    loadApprovedPublicStartupBySlug(...args),
  loadPublicStartupRoles: (): unknown => loadPublicStartupRoles(),
  loadPublicStartupRoleMatches: (...args: unknown[]): unknown =>
    loadPublicStartupRoleMatches(...args),
  loadPublicStartupRoleBySlug: (...args: unknown[]): unknown =>
    loadPublicStartupRoleBySlug(...args),
}));

const { handlePublicApiGet, methodNotAllowed } = await import("./http");

let caller = 0;
function get(path: string, ip = `198.51.100.${++caller}`) {
  const url = new URL(`https://www.aitcommunity.org/api/v1/${path}`);
  const segments = url.pathname.split("/").slice(3).filter(Boolean);
  return handlePublicApiGet(
    new Request(url, { headers: { "x-forwarded-for": ip } }),
    segments,
  );
}

type Body = {
  code: string;
  data: Record<string, unknown>[] & Record<string, unknown>;
  pagination: Record<string, unknown>;
  errors: { parameter: string }[];
  operations: { path: string }[];
};
const json = async (res: Response) => (await res.json()) as Body;

const EVENT = {
  id: 1,
  slug: "demo-night",
  title: "Demo night",
  summary: "Show your work.",
  type: "meetup",
  status: "published",
  format: "in-person",
  date: "2026-12-10T00:00:00.000Z",
  location: "Utrecht",
  price: null,
  description: {
    root: {
      children: [
        { type: "paragraph", children: [{ type: "text", text: "Come." }] },
      ],
    },
  },
  organizerId: "private-user",
  submittedBy: "private-user",
  reviewStatus: "approved",
  aitFitScore: 9,
  registrationQuestions: [{ q: "private" }],
};

const CARD = {
  id: "1",
  slug: "acme",
  name: "Acme",
  homepage: "https://acme.example",
  category: "agents",
  sources: ["https://source.example"],
  region: "Utrecht",
  lat: 52,
  lng: 5,
  country: "NL",
  stage: null,
  logoUrl: null,
  description: "Agents.",
  founders: [{ name: "Private Person" }],
  investors: [],
  exitStatus: null,
  jobsUrl: null,
  openRoleCount: 2,
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  hiddenEventCommunityIds.mockReset().mockResolvedValue(["hidden-1"]);
  find.mockReset().mockResolvedValue({ docs: [EVENT], totalDocs: 1 });
  loadStartupDirectory
    .mockReset()
    .mockResolvedValue({ items: [CARD], total: 1 });
  loadPublicStartupRoles.mockReset().mockResolvedValue([]);
  loadPublicStartupRoleMatches.mockReset().mockResolvedValue(null);
});

describe("public read API", () => {
  it("asks for events as a signed-out visitor", async () => {
    await get("events");
    await get("events/demo-night");

    expect(hiddenEventCommunityIds).toHaveBeenCalledWith({}, null);
    for (const [query] of find.mock.calls as [
      { where: unknown; draft: boolean },
    ][]) {
      const where = JSON.stringify(query.where);
      expect(where).toContain('"published"');
      expect(where).toContain("hidden-1");
      expect(query.draft).toBe(false);
    }
  });

  it("answers with public fields only", async () => {
    const list = await json(await get("events"));
    const one = await json(await get("events/demo-night"));
    const startups = await json(await get("startups"));

    expect(one.data.description).toBe("Come.");
    expect(list.data[0]).toMatchObject({
      slug: "demo-night",
      url: "https://www.aitcommunity.org/en/events/demo-night",
    });
    expect(startups.data[0]).toMatchObject({ slug: "acme", openJobs: 2 });
    const sent = JSON.stringify([list, one, startups]);
    for (const secret of [
      "private",
      "Private Person",
      "organizerId",
      "aitFitScore",
      "reviewStatus",
      "founders",
    ]) {
      expect(sent).not.toContain(secret);
    }
  });

  it("never widens a job search it cannot match", async () => {
    const role = {
      id: "r1",
      startupSlug: "acme",
      startupName: "Acme",
      slug: "acme-engineer",
      title: "Engineer",
      location: "Utrecht",
      workType: null,
      sourceUrl: "https://acme.example/jobs/1",
      applyUrl: null,
      status: "open",
    };
    vi.resetModules();
    loadPublicStartupRoles.mockResolvedValue([role]);
    const { searchJobs } = await import("./jobs");
    const search = (input: object) =>
      searchJobs({ lang: "en", page: 1, ...input } as never);

    expect((await search({})).data).toHaveLength(1);
    for (const input of [
      { company: "foo_bar" },
      { company: "x".repeat(100) },
      { location: "all" },
      { q: "???" },
    ]) {
      expect((await search(input)).data, JSON.stringify(input)).toEqual([]);
    }
  });

  it("keeps a cancelled event readable, with its status", async () => {
    find.mockResolvedValue({ docs: [{ ...EVENT, status: "cancelled" }] });
    const { data } = await json(await get("events/demo-night"));
    expect(data.status).toBe("cancelled");
    expect(JSON.stringify(find.mock.calls[0])).toContain("cancelled");
  });

  it("answers 503, not an empty list, when the data cannot be read", async () => {
    hiddenEventCommunityIds.mockRejectedValue(new Error("db down"));
    loadStartupDirectory.mockRejectedValue(new Error("db down"));
    loadPublicStartupRoles.mockRejectedValue(new Error("db down"));

    for (const path of ["events", "startups", "jobs"]) {
      const res = await get(path);
      expect(res.status, path).toBe(503);
      const body = await json(res);
      expect(body.code).toBe("unavailable");
      expect(JSON.stringify(body)).not.toContain("db down");
    }
  });

  it("answers a page past the end with no items", async () => {
    const body = await json(await get("startups?page=9"));

    expect(body.data).toEqual([]);
    expect(body.pagination).toMatchObject({
      page: 9,
      total: 1,
      hasMore: false,
    });
  });

  it("names the parameters it refuses", async () => {
    const cases: [string, string][] = [
      ["events?limit=5", "limit"],
      ["events?page=0", "page"],
      ["events?type=party", "type"],
      ["events?q=a&q=b", "q"],
      ["events/demo-night?slug=other", "slug"],
      ["events/..%2Fx", "slug"],
    ];
    for (const [path, parameter] of cases) {
      const res = await get(path);
      expect(res.status, path).toBe(400);
      expect(res.headers.get("Content-Type")).toBe("application/problem+json");
      const { errors } = await json(res);
      expect(errors.map((e) => e.parameter)).toContain(parameter);
    }
  });

  it("answers 404 for an unknown path or item", async () => {
    find.mockResolvedValue({ docs: [] });
    expect((await get("nothing")).status).toBe(404);
    expect((await get("events/none")).status).toBe(404);
  });

  it("is read only", async () => {
    const res = methodNotAllowed();
    expect(res.status).toBe(405);
    expect(res.headers.get("Allow")).toContain("GET");
  });

  it("lists its operations at the root", async () => {
    const { operations } = await json(await get(""));
    expect(operations.map((o) => o.path)).toContain("/api/v1/events/{slug}");
  });

  it("limits each address and says when to retry", async () => {
    const ip = "203.0.113.99";
    for (let i = 0; i < 60; i++) await get("", ip);
    const res = await get("", ip);

    expect(res.status).toBe(429);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect(res.headers.get("RateLimit-Remaining")).toBe("0");
  });
});
