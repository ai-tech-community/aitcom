import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ event: vi.fn(), robots: vi.fn() }));
vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/hackathon/resolve-public-hackathon", () => ({
  findPublicEvent: state.event,
  resolvePublicHackathonPage: vi.fn(),
}));
vi.mock("@/server/communities/community-discovery", () => ({
  communitySearchRobots: state.robots,
}));
vi.mock("@/server/events/event-hosts-queries", () => ({
  loadEventHost: vi.fn(),
}));
vi.mock("@/server/hackathon/hub-viewer", () => ({
  getHubViewerContext: vi.fn(),
}));
vi.mock("@/components/hackathon/hub/hackathon-breadcrumb", () => ({
  HackathonBreadcrumb: () => null,
}));
vi.mock("@/components/hackathon/hub/hackathon-header", () => ({
  HackathonHeader: () => null,
}));
vi.mock("@/components/hackathon/hub/hackathon-tab-bar", () => ({
  HackathonTabBar: () => null,
}));

import { generateMetadata } from "./layout";

const params = Promise.resolve({ locale: "en" as const, slug: "demo-day" });

beforeEach(() => vi.resetAllMocks());

describe("event layout metadata", () => {
  it.each([{ robots: { index: false } }, {}])(
    "gives an event's pages the search rule of its community: %o",
    async (rule) => {
      state.event.mockResolvedValue({ communityId: "c1" });
      state.robots.mockResolvedValue(rule);
      expect(await generateMetadata({ params })).toEqual(rule);
      expect(state.robots).toHaveBeenCalledWith({}, { id: "c1" });
    },
  );

  it.each([null, { communityId: null }])(
    "leaves an event without a community alone: %o",
    async (event) => {
      state.event.mockResolvedValue(event);
      expect(await generateMetadata({ params })).toEqual({});
      expect(state.robots).not.toHaveBeenCalled();
    },
  );
});
