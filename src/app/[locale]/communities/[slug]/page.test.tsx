import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  enabled: vi.fn(),
  stage: vi.fn(),
  steps: vi.fn(),
  topics: vi.fn(),
  feed: vi.fn(),
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: mocks.enabled,
}));
vi.mock("@/server/better-auth/hub-session-server", () => ({
  loadHubAuthSeed: async () => ({
    initialUser: { id: "user" },
    initialMemberships: [
      { slug: "workbench", role: "member", status: "active" },
    ],
  }),
}));
vi.mock("@/trpc/server", () => ({
  api: {
    activation: { myStage: { prefetch: mocks.stage } },
    onboardingSteps: { listForMe: { prefetch: mocks.steps } },
    topics: { list: { prefetch: mocks.topics } },
    feed: { getActivity: { prefetchInfinite: mocks.feed } },
  },
  HydrateClient: () => null,
}));
vi.mock("./_overview-client", () => ({
  CommunityOverviewPageClient: () => null,
}));

import Page from "./page";

describe("Community home prefetch", () => {
  beforeEach(() => vi.clearAllMocks());

  it("leaves welcome and feed queries to the legacy page with the flag off", async () => {
    mocks.enabled.mockReturnValue(false);
    await Page({ params: Promise.resolve({ slug: "workbench" }) });
    for (const prefetch of [
      mocks.stage,
      mocks.steps,
      mocks.topics,
      mocks.feed,
    ]) {
      expect(prefetch).not.toHaveBeenCalled();
    }
  });

  it("prefetches welcome data without holding up redesigned member Home", async () => {
    mocks.enabled.mockReturnValue(true);
    const pending = new Promise(() => {
      // Simulate welcome reads that are still in flight at first paint.
    });
    mocks.stage.mockReturnValueOnce(pending);
    mocks.steps.mockReturnValueOnce(pending);
    await Page({ params: Promise.resolve({ slug: "workbench" }) });
    expect(mocks.stage).toHaveBeenCalledWith({ slug: "workbench" });
    expect(mocks.steps).toHaveBeenCalledWith({ slug: "workbench" });
    expect(mocks.topics).toHaveBeenCalledWith({ communitySlug: "workbench" });
    expect(mocks.feed).toHaveBeenCalledWith({ communitySlug: "workbench" });
  });
});
