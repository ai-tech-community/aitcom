import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../../messages/en.json";

const m = vi.hoisted(() => ({
  events: vi.fn(),
  courses: vi.fn(),
  roster: vi.fn(),
  stack: vi.fn(),
  forum: vi.fn(),
  gallery: vi.fn(),
}));

vi.mock("@/trpc/react", () => ({
  api: {
    events: { getCommunityEvents: { useQuery: m.events } },
    classrooms: { list: { useQuery: m.courses } },
    communities: {
      getMembers: { useQuery: m.roster },
      getMemberStack: { useQuery: m.stack },
    },
    forum: { getThreads: { useQuery: m.forum } },
    gallery: { list: { useQuery: m.gallery } },
  },
}));
vi.mock("@/i18n/navigation", () => ({
  Link: (props: ComponentProps<"a">) => <a {...props} />,
}));

import { CommunityPublicPreview } from "./community-public-preview";

const spaces = [
  { href: "/communities/workbench/classroom", label: "Courses" },
  { href: "/communities/workbench/forum", label: "Forum" },
  { href: "/communities/workbench/events", label: "Events" },
  { href: "/communities/workbench/gallery", label: "Gallery" },
];
function show(
  props: Partial<ComponentProps<typeof CommunityPublicPreview>> = {},
) {
  return render(
    <NextIntlClientProvider locale="en" messages={en}>
      <CommunityPublicPreview
        slug="workbench"
        canReadContent
        memberCount={12}
        spaces={spaces}
        spacesPending={false}
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  m.events.mockReturnValue({
    data: [
      {
        id: 1,
        date: "2099-01-01",
        title: "Repair day",
        slug: "repair-day",
        type: "workshop",
        location: "Amsterdam",
        status: "published",
      },
      { id: 2, date: "2001-01-01", title: "Past meetup" },
    ],
  });
  m.courses.mockReturnValue({
    data: [
      { status: "published", isPublic: true },
      { status: "published", isPublic: false },
      { status: "draft", isPublic: true },
    ],
  });
  m.stack.mockReturnValue({
    data: {
      faces: [{ userId: "ada", displayName: "Ada", image: null }],
      total: 12,
    },
  });
  m.forum.mockReturnValue({
    data: {
      threads: [
        {
          id: 1,
          slug: "first",
          title: "First conversation",
          createdAt: "2025-05-06",
        },
        {
          id: 2,
          slug: "second",
          title: "Second conversation",
          createdAt: "2026-05-06",
        },
      ],
    },
  });
  m.gallery.mockReturnValue({
    data: {
      items: [
        {
          id: 1,
          visibility: "community",
          hidden: false,
          caption: "Members only",
        },
        {
          id: 2,
          visibility: "public",
          hidden: true,
          caption: "Reported photo",
        },
        {
          id: 3,
          visibility: "public",
          hidden: false,
          caption: "The workbench",
          thumbnailUrl: "https://example.com/bench.jpg",
        },
      ],
    },
  });
});

describe("public community preview", () => {
  it("gives public faces a visible member count and groups the public facts in About", () => {
    show();
    const about = within(screen.getByRole("region", { name: "About" }));
    expect(about.getByText("12 members")).toBeVisible();
    expect(about.getByRole("img", { name: "Ada" })).toBeVisible();
    expect(about.getByText("1 upcoming event")).toBeVisible();
    expect(about.getByText("1 course")).toBeVisible();
    expect(about.getByText("4 spaces")).toBeVisible();
    expect(about.queryByText(/Organized by/)).toBeNull();
    expect(m.roster).not.toHaveBeenCalled();
  });

  it("keeps all restricted content and facts out even with cached results", () => {
    const { container } = show({ canReadContent: false, memberCount: null });
    expect(container).toHaveTextContent(en.redesign.join.frontDoor.memberFeed);
    expect(screen.queryByRole("region")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
    expect(m.roster).not.toHaveBeenCalled();
    [m.events, m.courses, m.stack, m.forum, m.gallery].forEach((read) =>
      expect(read).toHaveBeenCalledWith(expect.anything(), {
        enabled: false,
      }),
    );
  });

  it("links to the public photo, next event and recent public threads", () => {
    show();
    const preview = within(
      screen.getByRole("region", { name: "A look inside" }),
    );
    expect(
      preview.getByRole("link", { name: "The workbench" }),
    ).toHaveAttribute("href", "/communities/workbench/gallery?item=3");
    expect(screen.getByRole("link", { name: /Repair day/ })).toHaveAttribute(
      "href",
      "/events/repair-day",
    );
    expect(screen.getAllByText("Repair day")).toHaveLength(1);
    expect(screen.getByRole("link", { name: /view all/i })).toHaveAttribute(
      "href",
      "/communities/workbench/events",
    );
    expect(
      preview.queryByRole("link", {
        name: /Members only|Reported photo|Past meetup/,
      }),
    ).toBeNull();
    expect(
      within(preview.getByRole("list", { name: "Recent public discussions" }))
        .getAllByRole("link")
        .map((thread) => thread.getAttribute("href")),
    ).toEqual([
      "/communities/workbench/forum/second",
      "/communities/workbench/forum/first",
    ]);
  });

  it("omits the read, count and rows when the Events space is hidden, even with data cached", () => {
    show({ spaces: spaces.filter(({ label }) => label !== "Events") });
    expect(m.events).toHaveBeenCalledWith(
      { communitySlug: "workbench" },
      { enabled: false },
    );
    expect(screen.queryByText("1 upcoming event")).toBeNull();
    expect(screen.queryByText("Repair day")).toBeNull();
    expect(
      screen.queryByText(en.communities.profile.upcomingEvents),
    ).toBeNull();
  });

  it("shows verified space links when there is no public content to preview", () => {
    m.events.mockReturnValue({});
    m.forum.mockReturnValue({});
    m.gallery.mockReturnValue({});
    show({
      spaces: [
        { href: "/communities/workbench/magazine", label: "Magazine" },
        spaces[3]!,
      ],
    });
    const fallback = within(
      screen.getByRole("region", { name: "Explore the spaces" }),
    );
    expect(fallback.getByRole("link", { name: "Magazine" })).toHaveAttribute(
      "href",
      "/communities/workbench/magazine",
    );
    expect(fallback.getByRole("link", { name: "Gallery" })).toHaveAttribute(
      "href",
      "/communities/workbench/gallery",
    );
    expect(
      screen.queryByText(en.redesign.join.frontDoor.memberFeed),
    ).toBeNull();
  });

  it("holds the fallback while public reads are still loading", () => {
    m.events.mockReturnValue({});
    m.forum.mockReturnValue({ isLoading: true });
    m.gallery.mockReturnValue({});
    show();
    expect(
      screen.queryByRole("region", { name: "Explore the spaces" }),
    ).toBeNull();
    expect(
      screen.queryByText(en.redesign.join.frontDoor.memberFeed),
    ).toBeNull();
  });
});
