import { beforeEach, describe, expect, it, vi } from "vitest";

const { getBySlug, getMembers, list } = vi.hoisted(() => ({
  getBySlug: vi.fn(),
  getMembers: vi.fn(),
  list: vi.fn(),
}));
vi.mock("@/trpc/server", () => ({
  api: { communities: { getBySlug, getMembers }, spaces: { list } },
}));

import { loadAuthCommunity } from "./_community-context";

const returnedCommunity = {
  slug: "workbench-notes",
  name: "Workbench Notes",
  logoUrl: null,
  bannerUrl: "https://example.com/workbench.jpg",
  bannerAlt: "A workbench",
  themeId: "plain",
  description: "  A place to share repairs. ",
  joinPolicy: "approval_required",
  isListedInDirectory: true,
  memberCount: 12,
  viewerCanReadContent: false,
  viewerMembershipStatus: null,
};

beforeEach(() => {
  vi.resetAllMocks();
  getBySlug.mockResolvedValue(returnedCommunity);
});

describe("auth community context", () => {
  it("keeps the cover and public identity but omits private-community roster and space facts", async () => {
    const community = await loadAuthCommunity(
      Promise.resolve({
        redirect: [
          "/fr/communities/workbench-notes/offers?secret=opaque",
          "/ignored",
        ],
      }),
    );
    expect(getBySlug).toHaveBeenCalledExactlyOnceWith({
      slug: "workbench-notes",
    });
    expect(community).toEqual({
      name: "Workbench Notes",
      logoUrl: null,
      description: "A place to share repairs.",
      joinPolicy: "approval_required",
      themeId: "plain",
      bannerUrl: "https://example.com/workbench.jpg",
      bannerAlt: "A workbench",
      memberCount: null,
    });
    expect(getMembers).not.toHaveBeenCalled();
    expect(list).not.toHaveBeenCalled();
  });

  it("uses visible built-in spaces for a directory join without fetching the roster", async () => {
    getBySlug.mockResolvedValue({
      ...returnedCommunity,
      joinPolicy: "open",
      description: null,
    });
    list.mockResolvedValue([
      { kind: "room", name: "Room" },
      { kind: "builtin", builtinSurface: "gallery", name: null },
    ]);
    const community = await loadAuthCommunity(
      Promise.resolve({
        callbackUrl: "/nl/communities?join=workbench-notes#directory",
      }),
    );
    expect(getBySlug).toHaveBeenCalledExactlyOnceWith({
      slug: "workbench-notes",
    });
    expect(getMembers).not.toHaveBeenCalled();
    expect(community).toMatchObject({
      memberCount: 12,
      spaces: [{ kind: "builtin", builtinSurface: "gallery", name: null }],
    });
  });

  it("keeps the identity when an optional read fails", async () => {
    getBySlug.mockResolvedValue({
      ...returnedCommunity,
      joinPolicy: "open",
      description: null,
    });
    list.mockRejectedValueOnce(new Error("Unavailable"));
    const community = await loadAuthCommunity(
      Promise.resolve({ callbackUrl: "/nl/communities/workbench-notes" }),
    );
    expect(community).toMatchObject({
      memberCount: 12,
      name: "Workbench Notes",
    });
    expect(community?.spaces).toBeUndefined();
  });

  it("recognizes the existing callbackUrl alias and falls back if the identity read fails", async () => {
    getBySlug.mockRejectedValueOnce(new Error("Unreachable"));
    expect(
      await loadAuthCommunity(
        Promise.resolve({ callbackUrl: "/nl/communities/workbench-notes" }),
      ),
    ).toBeUndefined();
    expect(getBySlug).toHaveBeenCalledExactlyOnceWith({
      slug: "workbench-notes",
    });
  });

  it.each([
    "/fr/communities",
    "/en/invite/opaque",
    "/join/opaque",
    "/en/communities/%2F",
    "//www.aitcommunity.org/communities/workbench-notes",
    "https://www.aitcommunity.org/communities/workbench-notes",
  ])("uses generic entry on %s", async (redirect) => {
    expect(
      await loadAuthCommunity(Promise.resolve({ redirect })),
    ).toBeUndefined();
    expect(getBySlug).not.toHaveBeenCalled();
  });
});
