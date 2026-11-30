import { isValidElement, type ReactElement, type ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as PublicEventAccess from "@/server/events/public-event-access";
import type { EventGallerySection as Section } from "@/server/gallery/event-section";

/**
 * Invite-only communities stay off the public event page for signed-out
 * visitors and for signed-in people who are not active members. The page
 * uses the real `viewerMaySeeEvent` gate against this fixture.
 */
const state = vi.hoisted(() => ({
  redesign: false,
  userId: null as string | null,
  member: false,
  role: "member",
  date: "2026-10-18T09:00:00.000Z",
  status: "published",
  related: [] as Record<string, unknown>[],
  description: null as null | { root: { children: unknown[] } },
  coverImage: null as { id: number; url: string } | null,
  /** Set to render the hackathon overview instead of the standard layout. */
  challengeId: null as number | null,
  gallerySection: null as Section | null,
  community: {
    id: "runners",
    slug: "sunday-runners-demo",
    isListedInDirectory: true,
    joinPolicy: "invite_only",
  } as {
    id: string;
    slug: string;
    isListedInDirectory: boolean;
    joinPolicy: string;
  } | null,
}));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.redesign,
}));
vi.mock("@/server/events/event-hosts-queries", () => ({
  loadEventHost: async () => ({
    name: "Sunday Runners",
    slug: "sunday-runners-demo",
  }),
}));
vi.mock("@/server/hackathon/resolve-public-hackathon", () => ({
  resolvePublicHackathonPage: async () => ({ found: false }),
}));
vi.mock("server-only", () => ({}));

vi.mock("react", async () => {
  const actual = await vi.importActual("react");
  return {
    ...(actual as object),
    cache: (fn: unknown) => fn,
  };
});

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

vi.mock("next/image", () => ({
  default: () => null,
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getTranslations: async () => (key: string) => key,
}));

vi.mock("@/server/better-auth/server", () => ({
  getSession: async () =>
    state.userId ? { user: { id: state.userId } } : null,
}));

const loadGallery = vi.hoisted(() => vi.fn());
vi.mock("@/server/gallery/event-section", () => ({
  loadEventGallerySection: loadGallery,
}));

vi.mock("@/server/payload", () => ({
  getPayloadClient: async () => ({
    findByID: async () => ({ id: state.challengeId, rewards: {} }),
    find: async ({ limit }: { limit: number }) => ({
      docs: [
        {
          id: 85,
          slug: "sunday-10k-social-run-demo-1792244773622",
          title: "Sunday 10K Social Run (demo)",
          status: state.status,
          communityId: "runners",
          date: state.date,
          location: "Amsterdam",
          type: "meetup",
          description: state.description,
          summary: null,
          coverImage: state.coverImage,
          challengeId: state.challengeId,
        },
        ...(limit > 1 ? state.related : []),
      ],
    }),
  }),
}));

vi.mock("@/server/db", () => ({
  db: {
    query: {
      communities: {
        findFirst: async () => state.community,
      },
      communityMemberships: {
        findFirst: async () =>
          state.member
            ? {
                communityId: state.community?.id,
                role: state.role,
                status: "active",
              }
            : null,
      },
    },
  },
}));

vi.mock("@/server/events/public-event-access", async (importOriginal) => ({
  ...(await importOriginal<typeof PublicEventAccess>()),
  loadHiddenEventCommunityIds: async () => [],
}));

import { LexicalRenderer } from "@/lib/lexical";
import { PersonalEventAgenda } from "@/components/events/personal-event-agenda";
import { EventShareRow } from "@/components/event-share-row";
import { EventBreadcrumb } from "@/components/events/detail/event-breadcrumb";
import { EventReservationRail } from "@/components/events/detail/event-reservation-rail";
import { EventGallerySection } from "@/components/events/event-gallery-section";
import EventDetailPage, { generateMetadata } from "./page";

const params = () =>
  Promise.resolve({ slug: "sunday-10k-social-run-demo-1792244773622" });

beforeEach(() => {
  state.redesign = false;
  state.userId = null;
  state.member = false;
  state.role = "member";
  state.date = "2026-10-18T09:00:00.000Z";
  state.status = "published";
  state.related = [];
  state.description = null;
  state.coverImage = null;
  state.challengeId = null;
  state.gallerySection = null;
  loadGallery.mockReset();
  loadGallery.mockImplementation(async () => state.gallerySection);
  state.community = {
    id: "runners",
    slug: "sunday-runners-demo",
    isListedInDirectory: true,
    joinPolicy: "invite_only",
  };
});

function elements(node: ReactNode): ReactElement<Record<string, unknown>>[] {
  if (Array.isArray(node)) return node.flatMap(elements);
  if (!isValidElement<Record<string, unknown>>(node)) return [];
  return [node, ...elements(node.props.children as ReactNode)];
}

describe("personal event agendas", () => {
  it.each([null, 101])(
    "mounts the private agenda on a signed-in event page (challenge %s)",
    async (challengeId) => {
      state.userId = "member-1";
      state.member = true;
      state.challengeId = challengeId;
      const tree = elements(await EventDetailPage({ params: params() }));
      expect(
        tree.find((node) => node.type === PersonalEventAgenda)?.props.eventId,
      ).toBe(85);
    },
  );

  it("keeps the personal agenda off a signed-out public event page", async () => {
    state.community!.joinPolicy = "open";
    const tree = elements(await EventDetailPage({ params: params() }));
    expect(tree.some((node) => node.type === PersonalEventAgenda)).toBe(false);
  });
});

describe("event detail actions and cover", () => {
  it("shows the saved cover and a direct editor link to a community admin", async () => {
    state.userId = "admin-1";
    state.member = true;
    state.role = "admin";
    state.coverImage = { id: 42, url: "/media/event-cover.png" };
    const tree = elements(await EventDetailPage({ params: params() }));
    expect(
      tree.some((node) => node.props.heroImageUrl === "/media/event-cover.png"),
    ).toBe(true);
    expect(
      tree.some(
        (node) =>
          node.props.href ===
          "/communities/sunday-runners-demo/events/sunday-10k-social-run-demo-1792244773622/edit",
      ),
    ).toBe(true);
  });

  it("hides the editor link from a regular member", async () => {
    state.userId = "member-1";
    state.member = true;
    const tree = elements(await EventDetailPage({ params: params() }));
    expect(
      tree.some(
        (node) =>
          typeof node.props.href === "string" &&
          node.props.href.endsWith("/edit"),
      ),
    ).toBe(false);
  });
});

describe("invite-only community event page", () => {
  it("is not found for a signed-out visitor, including metadata", async () => {
    await expect(EventDetailPage({ params: params() })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    await expect(generateMetadata({ params: params() })).resolves.toEqual({});
  });

  it("is not found for a signed-in person who was not invited", async () => {
    state.userId = "signed-in-non-member";
    state.member = false;
    await expect(EventDetailPage({ params: params() })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    await expect(generateMetadata({ params: params() })).resolves.toEqual({});
  });

  it("keeps metadata for an active member of that community", async () => {
    state.userId = "member-1";
    state.member = true;
    const meta = await generateMetadata({ params: params() });
    expect(meta).not.toEqual({});
    expect(meta.title).toBe("Sunday 10K Social Run (demo)");
  });
});

describe("the event's photos and videos", () => {
  const section: Section = {
    communitySlug: "sunday-runners-demo",
    eventId: 85,
    items: [],
    total: 0,
    viewer: { kind: "member", canModerate: false },
  };

  /** Positions in the page's elements, in render order (-1: absent). */
  const sectionIndex = (tree: ReactElement<Record<string, unknown>>[]) =>
    tree.findIndex((node) => node.type === EventGallerySection);
  const attendeesIndex = (tree: ReactElement<Record<string, unknown>>[]) =>
    tree.findIndex((node) => node.props.children === "attendees");

  beforeEach(() => {
    state.userId = "member-1";
    state.member = true;
  });

  it("asks for the section as this viewer, for this event", async () => {
    await EventDetailPage({ params: params() });
    expect(loadGallery).toHaveBeenCalledTimes(1);
    const [deps, input] = loadGallery.mock.calls[0]! as [
      Record<string, unknown>,
      { event: { id: number; communityId: string }; userId: string },
    ];
    expect(deps).toEqual(
      expect.objectContaining({
        payload: expect.anything(),
        db: expect.anything(),
        storage: expect.any(Function),
      }),
    );
    expect(input.event).toMatchObject({ id: 85, communityId: "runners" });
    expect(input.userId).toBe("member-1");
  });

  it.each([
    ["the standard layout", null],
    ["the hackathon layout", 7],
  ])("renders it in %s, before the attendees", async (_label, challengeId) => {
    state.challengeId = challengeId;
    state.gallerySection = section;
    const tree = elements(await EventDetailPage({ params: params() }));
    const at = sectionIndex(tree);
    expect(at).toBeGreaterThanOrEqual(0);
    expect(tree[at]!.props.section).toBe(section);
    expect(at).toBeLessThan(attendeesIndex(tree));
    // The hackathon overview has no hero; the standard page does.
    expect(tree.some((node) => "heroImageUrl" in node.props)).toBe(
      challengeId === null,
    );
  });

  it("still shows the event when its photos fail to load", async () => {
    const failure = new Error("storage down");
    loadGallery.mockRejectedValue(failure);
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const tree = elements(await EventDetailPage({ params: params() }));
      expect(sectionIndex(tree)).toBe(-1);
      expect(attendeesIndex(tree)).toBeGreaterThanOrEqual(0);
      expect(log).toHaveBeenCalledWith(
        "[events] loading the event's photos failed",
        { eventId: 85, error: failure },
      );
    } finally {
      log.mockRestore();
    }
  });

  it.each([
    ["the standard layout", null],
    ["the hackathon layout", 7],
  ])("renders nothing in %s when there is no section", async (_l, id) => {
    state.challengeId = id;
    const tree = elements(await EventDetailPage({ params: params() }));
    expect(sectionIndex(tree)).toBe(-1);
  });
});

describe("redesigned event detail", () => {
  beforeEach(() => {
    state.redesign = true;
  });

  it("provides the same reservation rail for regular events and hackathons", async () => {
    state.userId = "member-1";
    state.member = true;
    for (const challengeId of [null, 31]) {
      state.challengeId = challengeId;
      const tree = elements(await EventDetailPage({ params: params() }));
      const rails = tree.filter((node) => node.type === EventReservationRail);
      expect(rails).toHaveLength(1);
      expect(rails[0]?.props).toMatchObject({
        slug: (await params()).slug,
        location: "Amsterdam",
      });
    }
  });

  it("puts the published description before sharing controls", async () => {
    state.userId = "member-1";
    state.member = true;
    state.description = {
      root: {
        children: [
          {
            type: "paragraph",
            children: [{ type: "text", text: "Bring a small repair." }],
          },
        ],
      },
    };
    const tree = elements(await EventDetailPage({ params: params() }));
    const descriptionAt = tree.findIndex(
      (node) => node.type === LexicalRenderer,
    );
    expect(descriptionAt).toBeGreaterThanOrEqual(0);
    expect(descriptionAt).toBeLessThan(
      tree.findIndex((node) => node.type === EventShareRow),
    );
  });

  it("uses the host community for the breadcrumb and removes the current listing from recommendations", async () => {
    state.userId = "member-1";
    state.member = true;
    state.date = "2099-12-12";
    state.related = [
      {
        id: 86,
        slug: "a-duplicate",
        title: "Sunday 10K Social Run (demo)",
        date: state.date,
        location: "Amsterdam",
        type: "meetup",
      },
      {
        id: 87,
        slug: "another-run",
        title: "Another run",
        date: state.date,
        location: "Amsterdam",
        type: "meetup",
      },
    ];

    const tree = elements(await EventDetailPage({ params: params() }));
    expect(
      tree.find((node) => node.type === EventBreadcrumb)?.props.community,
    ).toEqual({ name: "Sunday Runners", slug: "sunday-runners-demo" });
    const links = tree.map((node) => node.props.href);
    expect(links).toContain("/events/another-run");
    expect(links).not.toContain("/events/a-duplicate");
    expect(links).not.toContain(`/events/${(await params()).slug}`);
  });

  it("keeps the calendar destination alongside the recap fallback for a past event", async () => {
    state.userId = "member-1";
    state.member = true;
    state.date = "2020-10-18";
    const tree = elements(await EventDetailPage({ params: params() }));
    const rail = tree.find((node) => node.type === EventReservationRail);
    expect(rail).toBeDefined();
    const rendered = elements(
      await EventReservationRail(
        rail?.props as Parameters<typeof EventReservationRail>[0],
      ),
    );
    expect(rendered.some((node) => node.props.href === "/events")).toBe(true);
    expect(rendered.map((node) => node.props.href)).toContain(
      `/api/events/${(await params()).slug}/ics`,
    );
  });

  it.each(["published", "cancelled"])(
    "keeps the calendar link for an upcoming %s event",
    async (status) => {
      state.userId = "member-1";
      state.member = true;
      state.date = "2099-12-12";
      state.status = status;
      const tree = elements(await EventDetailPage({ params: params() }));
      const rail = tree.find((node) => node.type === EventReservationRail);
      expect(rail).toBeDefined();
      const rendered = elements(
        await EventReservationRail(
          rail?.props as Parameters<typeof EventReservationRail>[0],
        ),
      );
      const calendarHref = `/api/events/${(await params()).slug}/ics`;
      expect(rendered.map((node) => node.props.href)).toContain(calendarHref);
    },
  );

  it("keeps private event details hidden from guests", async () => {
    await expect(EventDetailPage({ params: params() })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
  });
});
