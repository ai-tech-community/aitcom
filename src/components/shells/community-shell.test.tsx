import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { CommunityShell } from "./community-shell";
import { Footer } from "@/components/footer";
import { PageMain } from "@/components/page-main";
import { Link } from "@/i18n/navigation";
import type { HubMembershipSeed } from "@/server/better-auth/hub-session";
import { usableMemberships } from "./community-switcher";

const m = vi.hoisted(() => ({
  pathname: "/communities/workbench-notes/spaces/workshop",
  linkProps: vi.fn(),
  spaces: [
    {
      id: "events",
      kind: "builtin",
      builtinSurface: "events",
      name: null,
      slug: "events",
    },
    {
      id: "forum",
      kind: "builtin",
      builtinSurface: "forum",
      name: null,
      slug: "forum",
    },
  ],
  rooms: [
    {
      id: "workshop",
      slug: "workshop",
      name: "Workshop",
      visibility: "public",
      membership: "active",
    },
    {
      id: "locked",
      slug: "locked",
      name: "Private workshop",
      visibility: "private",
      membership: null,
    },
  ],
  listSpaces: vi.fn(),
  listRooms: vi.fn(),
  unreadRooms: new Map<string, number>(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    onNavigate: _,
    prefetch,
    ...props
  }: React.ComponentProps<"a"> & {
    onNavigate?: () => void;
    prefetch?: boolean;
  }) => {
    m.linkProps({ href, prefetch });
    return <a href={href} {...props} />;
  },
  usePathname: () => m.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/components/communities/join-button", () => ({
  JoinButton: ({ actionVariant }: { actionVariant?: string }) => (
    <button type="button" data-variant={actionVariant ?? "default"}>
      Join
    </button>
  ),
}));
vi.mock("@/components/onboarding/onboarding-reminder", () => ({
  OnboardingReminderProvider: ({ children }: { children: React.ReactNode }) =>
    children,
  OnboardingReminderRow: () => <button type="button">Getting started</button>,
}));
vi.mock("@/components/communities/theme/community-theme-cover", () => ({
  CommunityThemeCover: () => <div>Cover</div>,
}));
vi.mock("@/components/communities/theme/community-theme-scope", () => ({
  CommunityThemeScope: ({
    themeId,
    children,
  }: {
    themeId: string;
    children: React.ReactNode;
  }) => (
    <div data-testid="theme" data-look={themeId}>
      {children}
    </div>
  ),
}));
vi.mock("@/components/shells/shell-header", () => ({
  ShellHeader: ({
    location,
    locationControl,
    section,
    destinations,
    leading,
    trailing,
  }: {
    location: string;
    locationControl?: React.ReactNode;
    section: string;
    destinations: { href: string }[];
    leading?: React.ReactNode;
    trailing?: React.ReactNode;
  }) => (
    <header>
      {leading}
      {locationControl ?? location} / {section}
      <span data-testid="search-destinations">
        {destinations.map(({ href }) => href).join(" ")}
      </span>
      {trailing}
    </header>
  ),
}));
vi.mock("@/components/inbox/messages-nav-link", () => ({
  MessagesNavLink: () => <Link href="/messages">Messages</Link>,
}));
vi.mock("./shell-unread", () => ({
  useShellUnread: () => ({
    rooms: m.unreadRooms,
    communities: new Set(["neighbor", "workbench-notes"]),
  }),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    spaces: {
      list: { useQuery: m.listSpaces },
      listRooms: { useQuery: m.listRooms },
    },
  },
}));

let desktopMedia: EventTarget & { matches: boolean };

beforeEach(() => {
  desktopMedia = Object.assign(new EventTarget(), { matches: true });
  vi.stubGlobal("matchMedia", (query: string) =>
    query === "(min-width: 64rem)"
      ? desktopMedia
      : Object.assign(new EventTarget(), { matches: false }),
  );
  m.pathname = "/communities/workbench-notes/spaces/workshop";
  m.linkProps.mockClear();
  m.listSpaces.mockReset().mockReturnValue({ data: m.spaces });
  m.listRooms.mockReset().mockReturnValue({ data: m.rooms });
  m.unreadRooms = new Map([
    ["workshop", 3],
    ["locked", 7],
  ]);
});

afterEach(() => vi.unstubAllGlobals());

function renderShell(
  canRead: boolean,
  role: "owner" | "member" | null,
  memberships?: HubMembershipSeed[],
  membershipState?: { retry?: () => void },
) {
  const community = {
    slug: "workbench-notes",
    name: "Workbench Notes",
    viewerCanReadContent: canRead,
    themeId: "night",
    joinPolicy: "open",
  } as React.ComponentProps<typeof CommunityShell>["community"];
  const tree = () => (
    <NextIntlClientProvider locale="en" messages={en}>
      <CommunityShell
        community={community}
        membershipStatus={role ? "active" : null}
        memberRole={role}
        user={role ? { id: "viewer" } : null}
        memberships={
          role
            ? (memberships ?? [
                {
                  slug: "neighbor",
                  name: "Neighbor Community",
                  status: "active",
                  role: "member",
                },
                {
                  slug: "workbench-notes",
                  name: "Workbench Notes",
                  status: "active",
                  role,
                },
                {
                  slug: "locked-site",
                  name: "Restricted Community",
                  status: "invited",
                  role: "member",
                },
              ])
            : []
        }
        retryMemberships={membershipState?.retry}
        showCover
      >
        <PageMain>Child page</PageMain>
      </CommunityShell>
    </NextIntlClientProvider>
  );
  const view = render(tree());
  return { ...view, update: () => view.rerender(tree()) };
}

describe("CommunityShell", () => {
  it.each(["member", null] as const)(
    "keeps the legacy site destinations in desktop community navigation for %s",
    (role) => {
      renderShell(true, role);
      fireEvent.click(
        within(screen.getByRole("banner")).getByRole("button", {
          name: "Hub navigation",
        }),
      );
      const panel = within(screen.getByRole("dialog"));
      expect(
        panel.getByRole("link", { name: "View source on GitHub" }),
      ).toHaveAttribute("href", "https://github.com/ai-tech-community/aitcom");
      for (const [name, href] of [
        [en.footer.privacy, "/privacy"],
        [en.footer.terms, "/terms"],
        [en.footer.security, "/security"],
        ["GitHub", "https://github.com/ai-tech-community"],
        ["Discord", "https://discord.gg"],
        ["X (Twitter)", "https://x.com"],
        ["LinkedIn", "https://linkedin.com"],
        ["Built by Klevox Studio", "https://klevox.com"],
      ]) {
        expect(panel.getByRole("link", { name })).toHaveAttribute("href", href);
      }
      expect(
        panel.getAllByRole("link").map((link) => link.getAttribute("href")),
      ).toEqual(
        expect.arrayContaining([
          "/",
          "/events",
          "/roles",
          "/jobs",
          "/blog",
          "/communities",
          "/startups",
          "/sponsors",
        ]),
      );
      const forum = panel.getByRole("link", { name: "Forum" });
      expect(forum).toHaveAttribute("href", "/forum");
      expect(forum).toHaveAccessibleDescription("The public conversations.");
      forum.focus();
      fireEvent.keyDown(forum, { key: "Home" });
      const first = panel.getByRole("link", { name: en.nav.explore });
      expect(first).toHaveFocus();
      fireEvent.keyDown(first, { key: "End" });
      expect(panel.getByRole("link", { name: "Ideas" })).toHaveFocus();
      if (role) {
        expect(panel.getByRole("link", { name: "Dashboard" })).toHaveAttribute(
          "href",
          "/dashboard",
        );
      } else {
        expect(panel.queryByRole("link", { name: "Dashboard" })).toBeNull();
      }
    },
  );

  it("only compacts the desktop navigation and scrolls the utilities for settings", () => {
    const { update } = renderShell(true, "owner");
    function checkRail(settings: boolean) {
      const rail = screen.getByRole("complementary");
      const nav = within(rail).getByRole("navigation", {
        name: "Community navigation",
      });
      const switcher = within(rail).getByRole("button", {
        name: "See all communities",
      });
      const size = settings ? "lg:min-h-8" : "lg:min-h-9";
      expect(within(nav).getByRole("link", { name: "Home" })).toHaveClass(size);
      expect(within(nav).getByRole("link", { name: "Forum" })).toHaveClass(
        size,
      );
      expect(nav.parentElement?.contains(switcher)).toBe(settings);
    }

    checkRail(false);
    m.pathname = "/communities/workbench-notes/settings/links";
    update();
    checkRail(true);
  });

  it("links the themed switcher to Hub, discovery and membership management", () => {
    // cmdk scrolls the selected option; jsdom has no layout API for this.
    Object.defineProperty(Element.prototype, "scrollIntoView", {
      configurable: true,
      value: vi.fn(),
    });
    renderShell(true, "owner");
    fireEvent.click(
      screen.getByRole("button", { name: "See all communities" }),
    );
    const switcher = within(
      screen.getByRole("dialog", { name: "Switch community" }),
    );
    expect(
      switcher.getByRole("combobox", { name: "Search your communities" }),
    ).toHaveFocus();
    expect(switcher.getByRole("link", { name: "AIT Hub" })).toHaveAttribute(
      "href",
      "/",
    );
    expect(
      switcher.getByRole("link", { name: "Discover communities" }),
    ).toHaveAttribute("href", "/communities");
    expect(
      switcher.getByRole("link", { name: "My communities" }),
    ).toHaveAttribute("href", "/dashboard/communities");
    expect(
      switcher.getByRole("option", {
        name: "Neighbor Community",
      }),
    ).toHaveAccessibleDescription("Unread messages");
    expect(
      within(
        switcher.getByRole("option", { name: "Workbench Notes" }),
      ).getByText("Owner"),
    ).toBeVisible();
    expect(
      switcher.queryByRole("option", { name: /Restricted Community/ }),
    ).toBeNull();
  });

  it("leaves keyboard events in the settings switcher dialog to the dialog", () => {
    const scrollBy = vi
      .spyOn(window, "scrollBy")
      .mockImplementation(() => undefined);
    m.pathname = "/communities/workbench-notes/settings/links";
    try {
      renderShell(true, "owner");
      const sidebar = screen.getByRole("complementary");
      fireEvent.click(
        within(sidebar).getByRole("button", { name: "See all communities" }),
      );
      const dialog = screen.getByRole("dialog", { name: "Switch community" });
      const hub = within(dialog).getByRole("link", { name: "AIT Hub" });
      expect(sidebar).not.toContainElement(dialog);
      act(() => hub.focus());
      expect(fireEvent.keyDown(hub, { key: " " })).toBe(true);
      expect(fireEvent.keyDown(hub, { key: "ArrowDown" })).toBe(true);
      expect(scrollBy).not.toHaveBeenCalled();
    } finally {
      scrollBy.mockRestore();
    }
  });

  it("keeps the mobile rail unmounted and only loads membership images at lg", () => {
    const logo = "/neighbor-membership-test.png";
    const imageSrc = vi.spyOn(HTMLImageElement.prototype, "src", "set");
    desktopMedia.matches = false;
    const setDesktop = (matches: boolean) => {
      act(() => {
        desktopMedia.matches = matches;
        desktopMedia.dispatchEvent(new Event("change"));
      });
    };

    try {
      renderShell(true, "member", [
        {
          slug: "neighbor",
          name: "Neighbor Community",
          logoUrl: logo,
          status: "active",
          role: "member",
        },
      ]);
      const rail = () =>
        screen.queryByRole("navigation", { name: "Communities" });
      expect(rail()).not.toBeInTheDocument();
      expect(imageSrc).not.toHaveBeenCalledWith(logo);

      setDesktop(true);
      expect(rail()).toBeInTheDocument();
      expect(imageSrc).toHaveBeenCalledWith(logo);
      expect(
        within(rail()!).getByRole("link", { name: /Neighbor Community/ }),
      ).toHaveAttribute("tabindex", "0");

      setDesktop(false);
      expect(rail()).not.toBeInTheDocument();
    } finally {
      imageSrc.mockRestore();
    }
  });

  it("keeps main in document flow with sticky rails and fixed mobile navigation", () => {
    renderShell(true, "member");
    const [main] = screen.getAllByRole("main");
    expect(screen.getAllByRole("main")).toHaveLength(1);
    expect(main).toContainElement(screen.getByText("Child page"));
    expect(main).toHaveClass("relative");
    expect(main).not.toHaveClass("overflow-y-auto");
    expect(main!.parentElement).toHaveClass("min-h-dvh");
    expect(main!.parentElement).not.toHaveClass("h-dvh", "overflow-clip");
    const bar = screen.getByRole("navigation", { name: "Community shortcuts" });
    expect(bar).toHaveClass("fixed");
    const spaces = screen.getByRole("complementary");
    const memberships = screen.getByRole("navigation", { name: "Communities" });
    for (const rail of [spaces, memberships]) {
      expect(rail).toHaveClass("lg:sticky", "lg:self-start", "print:hidden");
    }
    for (const chrome of [
      screen.getByRole("banner"),
      spaces,
      memberships,
      bar,
    ]) {
      expect(chrome.parentElement).toBe(main!.parentElement);
      expect(main).not.toContainElement(chrome);
    }
  });

  it("lists active memberships in order and shows the focused tile's name", async () => {
    const { container } = renderShell(true, "member");
    const rail = screen.getByRole("navigation", { name: "Communities" });
    const scrollport = container.querySelector<HTMLElement>(
      "[data-community-switch-scroll]",
    );
    expect(scrollport).toHaveClass("overflow-y-auto", "min-h-0");
    expect(rail).toContainElement(scrollport);
    expect(within(rail).queryByRole("link", { name: "AIT Hub" })).toBeNull();
    expect(
      within(screen.getByRole("banner")).getByRole("link", { name: "AIT Hub" }),
    ).toHaveAttribute("href", "/");
    const neighbor = within(rail).getByRole("link", {
      name: "Neighbor Community, unread messages",
    });
    const current = within(rail).getByRole("link", { name: "Workbench Notes" });
    expect(within(scrollport!).getAllByRole("link")).toEqual([
      neighbor,
      current,
    ]);
    expect(neighbor).toHaveAttribute("href", "/communities/neighbor");
    expect(m.linkProps).toHaveBeenCalledWith({
      href: "/communities/neighbor",
      prefetch: false,
    });
    expect(current).toHaveAttribute("href", "/communities/workbench-notes");
    expect(current).toHaveAttribute("aria-current", "location");
    expect(neighbor).not.toHaveAttribute("aria-current");
    expect(current).toHaveClass("ring-1", "before:w-0.5");
    const create = within(rail).getByRole("link", {
      name: "Create a community",
    });
    const discover = within(rail).getByRole("link", {
      name: "Discover communities",
    });
    expect(create).toHaveAttribute("href", "/communities?create=1");
    expect(discover).toHaveAttribute("href", "/communities");
    expect(discover.querySelector(".lucide-compass")).toBeInTheDocument();
    expect(scrollport).not.toContainElement(create);
    expect(scrollport).not.toContainElement(discover);
    act(() => neighbor.focus());
    expect(
      await screen.findByRole("tooltip", { name: "Neighbor Community" }),
    ).toBeInTheDocument();
  });

  it("scrolls the document from desktop rail links without handling button or modified keys", () => {
    const scrollBy = vi
      .spyOn(window, "scrollBy")
      .mockImplementation(() => undefined);
    m.pathname = "/communities/workbench-notes/settings/links";
    renderShell(true, "owner");
    const membership = screen.getByRole("link", { name: "Workbench Notes" });
    const sidebar = screen.getByRole("complementary");
    const forum = within(sidebar).getByRole("link", { name: "Forum" });
    const switcher = within(sidebar).getByRole("button", {
      name: "See all communities",
    });

    try {
      const page = window.innerHeight * 0.875;
      expect(fireEvent.keyDown(membership, { key: " " })).toBe(false);
      expect(fireEvent.keyDown(membership, { key: " ", shiftKey: true })).toBe(
        false,
      );
      expect(fireEvent.keyDown(forum, { key: "PageDown" })).toBe(false);
      expect(fireEvent.keyDown(forum, { key: "ArrowUp" })).toBe(false);
      expect(fireEvent.keyDown(forum, { key: "PageDown", ctrlKey: true })).toBe(
        true,
      );
      expect(fireEvent.keyDown(forum, { key: "Enter" })).toBe(true);
      expect(fireEvent.keyDown(switcher, { key: " " })).toBe(true);
      expect(scrollBy.mock.calls).toEqual([
        [0, page],
        [0, -page],
        [0, page],
        [0, -40],
      ]);
    } finally {
      scrollBy.mockRestore();
    }
  });

  it("roves through memberships and pinned actions from a single Tab stop", () => {
    const scrollBy = vi
      .spyOn(window, "scrollBy")
      .mockImplementation(() => undefined);
    try {
      renderShell(true, "member");
      const rail = screen.getByRole("navigation", { name: "Communities" });
      const [neighbor, current, create, discover] =
        within(rail).getAllByRole("link");
      const tabStops = () => rail.querySelectorAll('[tabindex="0"]');
      expect(Array.from(tabStops())).toEqual([neighbor]);
      act(() => neighbor!.focus());
      for (const [key, tile] of [
        ["ArrowDown", current],
        ["ArrowDown", create],
        ["ArrowDown", discover],
        ["ArrowDown", neighbor],
        ["ArrowUp", discover],
        ["Home", neighbor],
        ["End", discover],
      ] as const) {
        expect(fireEvent.keyDown(document.activeElement!, { key })).toBe(false);
        expect(tile).toHaveFocus();
        expect(Array.from(tabStops())).toEqual([tile]);
      }
      expect(fireEvent.keyDown(discover!, { key: "Enter" })).toBe(true);
      expect(scrollBy).not.toHaveBeenCalled();

      act(() => screen.getByRole("link", { name: "Forum" }).focus());
      expect(Array.from(tabStops())).toEqual([neighbor]);
    } finally {
      scrollBy.mockRestore();
    }
  });

  it("reuses the memberships retry, keeping the pinned actions available", async () => {
    const membershipState = { retry: vi.fn() as (() => void) | undefined };
    const { update } = renderShell(true, "owner", [], membershipState);
    const rail = screen.getByRole("navigation", { name: "Communities" });
    const label = "Couldn't load your communities — retry";
    const retry = within(rail).getByRole("button", { name: label });
    const create = within(rail).getByRole("link", {
      name: "Create a community",
    });
    expect(retry).toHaveAttribute("tabindex", "0");
    act(() => retry.focus());
    expect(retry).toHaveFocus();
    expect(await screen.findByRole("tooltip", { name: label })).toBeVisible();
    fireEvent.keyDown(retry, { key: "ArrowDown" });
    expect(create).toHaveFocus();
    fireEvent.keyDown(create, { key: "ArrowUp" });
    expect(retry).toHaveFocus();
    fireEvent.click(retry);
    expect(membershipState.retry).toHaveBeenCalledOnce();

    membershipState.retry = undefined;
    update();
    expect(retry).not.toBeInTheDocument();
    expect(create).toHaveFocus();
  });

  it("keeps 30 memberships in the scrollport and reveals the current tile on navigation", () => {
    const memberships: HubMembershipSeed[] = Array.from(
      { length: 29 },
      (_, index) => ({
        slug: `community-${index + 1}`,
        name: `Community ${index + 1}`,
        status: "active",
        role: "member",
      }),
    );
    memberships.push({
      slug: "workbench-notes",
      name: "Workbench Notes",
      status: "active",
      role: "owner",
    });
    const bounds = vi
      .spyOn(Element.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (this.hasAttribute("data-community-switch-scroll")) {
          return new DOMRect(0, 49, 72, 500);
        }
        if (this.getAttribute("aria-current") === "location") {
          return new DOMRect(
            12,
            580 -
              (this.closest("[data-community-switch-scroll]")?.scrollTop ?? 0),
            44,
            44,
          );
        }
        return new DOMRect();
      });
    const height = vi
      .spyOn(Element.prototype, "clientHeight", "get")
      .mockImplementation(function (this: Element) {
        return this.hasAttribute("data-community-switch-scroll") ? 500 : 0;
      });

    try {
      const { container, update } = renderShell(true, "owner", memberships);
      const rail = screen.getByRole("navigation", { name: "Communities" });
      const list = container.querySelector<HTMLElement>(
        "[data-community-switch-scroll]",
      )!;
      const links = within(list).getAllByRole("link");
      const current = within(list).getByRole("link", {
        name: "Workbench Notes",
      });
      expect(list).toHaveClass("flex-1", "min-h-0", "overflow-y-auto");
      expect(links.map((link) => link.getAttribute("href"))).toEqual(
        memberships.map(({ slug }) => `/communities/${slug}`),
      );
      expect(current).toHaveAttribute("aria-current", "location");
      const create = within(rail).getByRole("link", {
        name: "Create a community",
      });
      const discover = within(rail).getByRole("link", {
        name: "Discover communities",
      });
      expect(create.parentElement).toHaveClass("shrink-0");
      expect(discover.parentElement).toBe(create.parentElement);
      expect(list.nextElementSibling).toBe(create.parentElement);
      expect(list.scrollTop).toBe(75);

      act(() => links[28]!.focus());
      list.scrollTop = 0;
      fireEvent.keyDown(links[28]!, { key: "ArrowDown" });
      expect(current).toHaveFocus();
      expect(list.scrollTop).toBe(75);
      act(() => current.blur());

      list.scrollTop = 0;
      m.pathname = "/communities/workbench-notes/forum";
      update();
      expect(list.scrollTop).toBe(75);

      list.scrollTop = 100;
      m.pathname = "/communities/workbench-notes/events";
      update();
      expect(list.scrollTop).toBe(100);
    } finally {
      bounds.mockRestore();
      height.mockRestore();
    }
  });

  it.each(["Create a community", "Discover communities"])(
    "keeps the %s tooltip hoverable and dismisses it on pointer leave or resize",
    async (name) => {
      renderShell(true, "member");
      const rail = screen.getByRole("navigation", { name: "Communities" });
      const link = within(rail).getByRole("link", { name });
      const tooltip = () => screen.queryByRole("tooltip", { name });

      act(() => link.focus());
      expect(tooltip()).toBeInTheDocument();
      const content = tooltip()?.closest("[data-slot=tooltip-content]");
      expect(content).toBeInTheDocument();
      fireEvent(
        link,
        new MouseEvent("pointerout", { bubbles: true, relatedTarget: content }),
      );
      expect(tooltip()).toBeInTheDocument();
      fireEvent(
        content!,
        new MouseEvent("pointerout", {
          bubbles: true,
          relatedTarget: document.body,
        }),
      );
      await waitFor(() => expect(tooltip()).not.toBeInTheDocument());

      act(() => {
        link.blur();
        link.focus();
      });
      expect(tooltip()).toBeInTheDocument();
      fireEvent.resize(window);
      await waitFor(() => expect(tooltip()).not.toBeInTheDocument());
    },
  );

  it.each(["member", null] as const)(
    "offers the existing create flow from the mobile Spaces drawer for %s",
    (role) => {
      renderShell(true, role);
      const bar = screen.getByRole("navigation", {
        name: "Community shortcuts",
      });
      fireEvent.click(within(bar).getByRole("button", { name: /^Spaces/ }));
      const drawer = within(
        screen.getByRole("dialog", { name: "Community navigation" }),
      );
      expect(
        drawer.getByRole("link", { name: "Create a community" }),
      ).toHaveAttribute("href", "/communities?create=1");
      if (role) {
        expect(
          drawer.getByRole("link", { name: "Workbench Notes" }),
        ).toHaveAttribute("href", "/communities/workbench-notes");
        expect(
          drawer.getByRole("button", { name: "See all communities" }),
        ).toBeVisible();
      }
    },
  );

  it("shows Create and Discover in the community guest rail", () => {
    renderShell(true, null);
    const rail = screen.getByRole("navigation", { name: "Communities" });
    expect(
      within(rail)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual(["/communities?create=1", "/communities"]);
  });

  it("groups community pages and rooms, shows active-room unread and keeps owner links", () => {
    renderShell(true, "owner");
    const navigation = screen.getByRole("navigation", {
      name: "Community navigation",
    });
    const forum = within(navigation).getByRole("link", { name: "Forum" });
    expect(within(navigation).getAllByRole("link").slice(0, 3)).toEqual([
      within(navigation).getByRole("link", { name: "Home" }),
      within(navigation).getByRole("link", { name: "Events" }),
      forum,
    ]);
    expect(
      within(navigation).getByRole("group", { name: "Community" }),
    ).toContainElement(forum);
    expect(
      within(navigation).getByRole("group", { name: "Rooms" }),
    ).not.toContainElement(forum);
    expect(screen.getByRole("banner")).toHaveTextContent("Workbench Notes");
    expect(screen.getByRole("banner")).toHaveTextContent("Workshop");
    const rail = navigation.closest("[data-community-rail]")!;
    expect(
      within(rail as HTMLElement).queryByRole("link", {
        name: "Workbench Notes",
      }),
    ).toBeNull();
    expect(
      within(rail as HTMLElement).getByRole("button", {
        name: "See all communities",
      }),
    ).toBeVisible();
    const shortcut = screen.getByRole("link", {
      name: "Neighbor Community, unread messages",
    });
    expect(shortcut).toHaveAttribute("href", "/communities/neighbor");
    expect(navigation.parentElement).not.toContainElement(shortcut);
    expect(
      screen.queryByRole("link", { name: /Restricted Community/ }),
    ).toBeNull();
    expect(
      within(navigation).getByRole("link", {
        name: "Workshop, 3 unread messages",
      }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      within(navigation).getByRole("button", { name: "Getting started" }),
    ).toBeInTheDocument();
    expect(
      within(navigation).queryByRole("link", { name: "Invite friends" }),
    ).toBeNull();
    expect(
      screen.getByRole("link", { name: "Invite friends" }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("search-destinations")).not.toHaveTextContent(
      "/referrals",
    );
    expect(
      within(navigation).getByRole("link", {
        name: "Private workshop, Private room, access required",
      }),
    ).not.toHaveTextContent("7");
    expect(
      within(navigation).getByRole("link", { name: "Settings" }),
    ).toBeInTheDocument();
    const theme = screen.getByTestId("theme");
    expect(theme).toHaveAttribute("data-look", "night");
    expect(theme).toContainElement(navigation);
    expect(theme).toContainElement(screen.getByRole("banner"));
    expect(theme).toContainElement(screen.getByText("Child page"));
  });

  it("reflects the shared room snapshot and keeps the badge clear once marked read", () => {
    m.pathname = "/communities/workbench-notes";
    const { update } = renderShell(true, "member");
    expect(
      screen.getByRole("button", { name: "Spaces, 3 unread messages" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Workshop, 3 unread messages" }),
    ).toBeInTheDocument();
    m.pathname = "/communities/workbench-notes/spaces/workshop";
    update();
    expect(
      screen.getByRole("link", { name: "Workshop, 3 unread messages" }),
    ).toHaveAttribute("aria-current", "page");
    m.unreadRooms = new Map();
    update();
    expect(screen.queryByRole("button", { name: /unread/ })).toBeNull();
    m.pathname = "/communities/workbench-notes/forum";
    update();
    expect(screen.getByRole("link", { name: "Workshop" })).toBeInTheDocument();
  });

  it("omits stale restricted rows from the rail, finder and unread queries for outsiders", () => {
    renderShell(false, null);
    expect(screen.getByTestId("search-destinations")).not.toHaveTextContent(
      /\/workbench-notes\//,
    );
    expect(screen.queryByRole("link", { name: "Forum" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
    expect(m.listSpaces).toHaveBeenCalledWith(
      { slug: "workbench-notes" },
      { enabled: false },
    );
    expect(m.listRooms).toHaveBeenCalledWith(
      { slug: "workbench-notes" },
      { enabled: false },
    );
  });

  it("keeps the Forum active for a discussion deep link and hides Manage for members", () => {
    m.pathname = "/communities/workbench-notes/forum/a-thread";
    renderShell(true, "member");
    expect(screen.getByRole("link", { name: "Forum" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.queryByRole("link", { name: "Settings" })).toBeNull();
  });
});

it("shares footer destinations and labels with the drawer's Legal and Connect landmarks", () => {
  const footer = render(
    <NextIntlClientProvider locale="en" messages={en}>
      <Footer />
    </NextIntlClientProvider>,
  );
  const footerLinks = (name: string) =>
    within(footer.getByRole("navigation", { name }))
      .getAllByRole("link")
      .map((link) => [link.textContent, link.getAttribute("href")]);
  const legalLinks = footerLinks("Legal");
  const socialLinks = footerLinks("Connect");
  const studio = footer
    .getByRole("link", { name: "KLEVOX STUDIO" })
    .getAttribute("href");
  footer.unmount();

  renderShell(true, "member");
  fireEvent.click(screen.getByRole("button", { name: "Hub navigation" }));
  const drawer = within(screen.getByRole("dialog", { name: "Hub navigation" }));
  for (const [name, expected] of [
    ["Legal", legalLinks],
    ["Connect", [...socialLinks, ["Built by Klevox Studio", studio]]],
  ] as const) {
    const links = within(drawer.getByRole("navigation", { name })).getAllByRole(
      "link",
    );
    expect(
      links.map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual(expected);
    const first = links[0]!;
    const last = links.at(-1)!;
    act(() => first.focus());
    fireEvent.keyDown(first, { key: "ArrowDown" });
    expect(links[1]).toHaveFocus();
    fireEvent.keyDown(links[1]!, { key: "End" });
    expect(last).toHaveFocus();
    fireEvent.keyDown(last, { key: "Home" });
    expect(first).toHaveFocus();
    fireEvent.keyDown(first, { key: "ArrowUp" });
    expect(last).toHaveFocus();
  }
});

describe("community switcher", () => {
  it("only accepts active and usable memberships", () => {
    const rows = (
      ["active", "pending_approval", "invited", "banned"] as const
    ).map((status) => ({
      slug: status,
      role: "member" as const,
      status,
    }));
    expect(usableMemberships(rows)).toEqual([rows[0]]);
  });
});

it("uses Courses for the redesigned course destination and its page breadcrumb", () => {
  m.pathname = "/communities/workbench-notes/classroom/repair";
  m.listSpaces.mockReturnValue({
    data: [
      {
        id: "course",
        kind: "builtin",
        builtinSurface: "classroom",
        name: "Course",
        slug: "classroom",
      },
    ],
  });
  renderShell(true, "member");
  expect(screen.getByRole("link", { name: "Courses" })).toHaveAttribute(
    "href",
    "/communities/workbench-notes/classroom",
  );
  expect(screen.getByRole("banner")).toHaveTextContent("/ Courses");
});

it("keeps the final Manage link in the scrollport and footer links outside it", () => {
  const { container } = renderShell(true, "owner");
  const rail = container.querySelector("[data-community-rail]");
  const scrollport = rail?.querySelector("[data-community-rail-scroll]");
  expect(scrollport).toHaveClass("overflow-y-auto");
  expect(
    scrollport?.querySelector(
      'a[href="/communities/workbench-notes/settings"]',
    ),
  ).toBeInTheDocument();
  expect(
    scrollport?.querySelector(
      'a[href="/communities/workbench-notes/referrals"]',
    ),
  ).toBeNull();
  expect(
    rail?.querySelector('a[href="/communities/workbench-notes/referrals"]'),
  ).toBeInTheDocument();
});

it("names gallery and ideas direct links without adding hidden destinations", () => {
  m.pathname = "/communities/workbench-notes/gallery";
  const { unmount } = renderShell(true, "member");
  expect(screen.getByRole("banner")).toHaveTextContent("/ Gallery");
  expect(screen.getByTestId("search-destinations")).not.toHaveTextContent(
    "/gallery",
  );
  unmount();

  m.pathname = "/communities/workbench-notes/ideas";
  renderShell(false, null);
  expect(screen.getByRole("banner")).toHaveTextContent("/ Community page");
});

it("keeps join available with secondary styling while browsing offers", () => {
  m.pathname = "/communities/workbench-notes/offers";
  renderShell(false, null);
  const joinButtons = screen.getAllByRole("button", { name: "Join" });
  expect(joinButtons).toHaveLength(2);
  for (const join of joinButtons)
    expect(join).toHaveAttribute("data-variant", "outline");
});
