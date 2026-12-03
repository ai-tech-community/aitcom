import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  operator: false,
  userId: null as string | null,
  calls: [] as Array<{
    scope?: string;
    includePending?: boolean;
    locale: string;
    query: { q: string; page: number; ai: string; hiring: string };
  }>,
}));

vi.mock("@/server/better-auth/server", () => ({
  getSession: async () =>
    state.userId ? { user: { id: state.userId } } : null,
}));

vi.mock("@/server/awesome-ai-oss/operator", () => ({
  userIsHubOperator: async () => state.operator,
}));

vi.mock("@/server/startups/queries", () => ({
  queryStartupDirectory: async (input: (typeof state.calls)[number]) => {
    state.calls.push(input);
    const count = input.scope === "map" ? 40 : 24;
    return {
      items: Array.from({ length: count }, (_, index) => ({
        id: `row-${index}`,
      })),
      page: input.scope === "map" ? 1 : input.query.page,
      totalPages: input.scope === "map" ? 1 : 4,
      total: input.scope === "map" ? 40 : 80,
      pageSize: 24,
      catalogTotal: 80,
      filterOptions: { regions: ["Berlin, Germany"], stages: ["Seed"] },
      counts: {
        countries: [{ code: "DE", count: 10 }],
        categories: [{ id: "models", count: 80 }],
        ai: { yes: 10, no: 5 },
        hiring: 3,
      },
    };
  },
}));

import { GET } from "./route";

beforeEach(() => {
  state.calls.length = 0;
  state.operator = false;
  state.userId = null;
});

describe("GET /api/startups/directory", () => {
  it("returns the current page of 24 rows for search and filters", async () => {
    const response = await GET(
      new Request(
        "https://www.aitcommunity.org/api/startups/directory?page=2&ai=1&hiring=1&q=acme&locale=nl",
      ),
    );
    const body = (await response.json()) as { items: unknown[] };
    expect(body.items).toHaveLength(24);
    expect(state.calls[0]).toMatchObject({
      scope: "page",
      includePending: false,
      locale: "nl",
      query: { page: 2, ai: "yes", hiring: "hiring", q: "acme" },
    });
  });

  it("loads every map match only when scope=map", async () => {
    const response = await GET(
      new Request(
        "https://www.aitcommunity.org/api/startups/directory?scope=map&view=map",
      ),
    );
    const body = (await response.json()) as { items: unknown[] };
    expect(body.items).toHaveLength(40);
    expect(state.calls[0]).toMatchObject({
      scope: "map",
      includePending: false,
    });
  });

  it("includes pending rows only for a hub operator", async () => {
    state.userId = "staff";
    state.operator = true;
    await GET(
      new Request("https://www.aitcommunity.org/api/startups/directory"),
    );
    expect(state.calls[0]).toMatchObject({
      includePending: true,
      scope: "page",
    });
    expect(state.calls[0]?.query.page).toBe(1);
  });
});
