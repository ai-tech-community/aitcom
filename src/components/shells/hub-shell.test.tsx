import { fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { Link } from "@/i18n/navigation";
import { ChatSignIn } from "@/components/messages/chat-sign-in";
import type * as ShellNavigation from "./shell-navigation";
import { HubShell } from "./hub-shell";
import { keyboardNavItems } from "@/components/site-nav";
import type { HubMembershipSeed } from "@/server/better-auth/hub-session";

const data = vi.hoisted(() => ({
  path: "/events/sample-event",
  desktop: true,
  search: "",
  spaces: [
    { data: [{ builtinSurface: "events", slug: "events" }] },
    { isError: true, data: [{ builtinSurface: "events", slug: "events" }] },
    { data: [{ builtinSurface: "forum", slug: "forum" }] },
  ],
  getSpaces: vi.fn(),
  membershipsFailed: false,
  retryMemberships: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(data.search),
}));
vi.mock("@/i18n/navigation", () => ({
  usePathname: () => data.path,
  useRouter: () => ({ push: vi.fn() }),
  Link: ({
    href,
    onNavigate: _,
    ...props
  }: React.ComponentProps<"a"> & { onNavigate?: () => void }) => (
    <a href={href} {...props} />
  ),
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: { useSession: () => ({ data: null }) },
}));
vi.mock("@/trpc/react", () => ({
  api: {
    communities: {
      getBySlug: { useQuery: () => ({ data: { name: "Workbench Notes" } }) },
      getMyCommunities: {
        useQuery: () => ({
          data: undefined,
          isError: data.membershipsFailed,
          refetch: data.retryMemberships,
        }),
      },
    },
    useQueries: (createQueries: (proxy: unknown) => unknown) => {
      createQueries({ spaces: { list: data.getSpaces } });
      return data.spaces;
    },
  },
}));
vi.mock("@/components/onboarding/onboarding-reminder", () => ({
  OnboardingReminderProvider: ({ children }: { children: React.ReactNode }) =>
    children,
  OnboardingReminderRow: () => <button type="button">Getting started</button>,
}));
vi.mock("@/components/inbox/messages-nav-link", () => ({
  MessagesNavLink: () => <Link href="/messages">Messages</Link>,
}));
vi.mock("./shell-header", () => ({
  ShellHeader: ({
    location,
    leading,
    locationControl,
    section,
    trailing,
    showGuestJoin,
  }: {
    location: string;
    leading: React.ReactNode;
    locationControl?: React.ReactNode;
    section: string;
    trailing: React.ReactNode;
    showGuestJoin: boolean;
  }) => (
    <header>
      {locationControl ?? <span data-testid="location">{location}</span>}
      {leading}
      <span data-testid="section">{section}</span>
      {trailing}
      {showGuestJoin && <Link href="/auth/signup">Header join</Link>}
    </header>
  ),
}));
vi.mock("./shell-navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof ShellNavigation>();
  return {
    ...actual,
    ShellDrawer: ({
      children,
    }: {
      children: (close: () => void) => React.ReactNode;
    }) => <div data-testid="hub-drawer">{children(() => undefined)}</div>,
  };
});

vi.mock("@/hooks/use-media-query", () => ({
  useMediaQuery: () => data.desktop,
}));

beforeEach(() => {
  data.path = "/events";
  data.search = "";
  data.desktop = true;
  data.membershipsFailed = false;
  data.retryMemberships.mockClear();
  data.getSpaces.mockClear();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
});

const publicPaths = [
  ...keyboardNavItems().map(({ href }) => href),
  "/collectors/about",
];
const memberPaths = [
  "/messages",
  "/dashboard",
  "/dashboard/communities",
  "/dashboard/events",
  "/dashboard/notifications",
  "/dashboard/settings",
  "/dashboard/payments",
  "/dashboard/onboarding",
  "/dashboard/agent",
  "/dashboard/jobs",
  "/dashboard/collectors",
];
const memberships: HubMembershipSeed[] = [
  { slug: "workbench", name: "Workbench", role: "owner", status: "active" },
  {
    slug: "pending",
    name: "Pending",
    role: "member",
    status: "pending_approval",
  },
];

function shell(
  signedIn = false,
  children: React.ReactNode = "Page",
  footer?: React.ReactNode,
) {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <HubShell
        initialUser={signedIn ? { id: "viewer" } : null}
        initialMemberships={signedIn ? memberships : []}
        footer={footer}
      >
        {children}
      </HubShell>
    </NextIntlClientProvider>
  );
}

function sidebar() {
  return within(document.querySelector<HTMLElement>("[data-hub-sidebar]")!);
}

describe("Hub frame", () => {
  it.each([false, true])(
    "renders authorized Hub destinations before hydration (signedIn=%s)",
    (signedIn) => {
      const html = renderToString(shell(signedIn));
      const doc = new DOMParser().parseFromString(html, "text/html");
      const navigation = doc.querySelector("[data-hub-sidebar]")!;
      const hrefs = [...navigation.querySelectorAll("a")].map((a) =>
        a.getAttribute("href"),
      );
      expect(hrefs).toEqual(expect.arrayContaining(publicPaths));
      for (const path of memberPaths) {
        if (signedIn) expect(hrefs).toContain(path);
        else expect(hrefs).not.toContain(path);
      }
    },
  );

  it.each([false, true])(
    "marks the Hub tile current and only shows eligible shortcuts (signedIn=%s)",
    (signedIn) => {
      render(shell(signedIn));
      const rail = within(
        screen.getByRole("navigation", { name: "Communities" }),
      );
      const hub = rail.getByRole("link", { name: "AIT Hub" });
      expect(hub).toHaveAttribute("aria-current", "location");
      expect(hub).toHaveAttribute("tabindex", "0");
      expect(hub).toHaveAttribute("href", "/");
      expect(
        rail.getAllByRole("link").map((link) => link.getAttribute("href")),
      ).toEqual(
        signedIn
          ? [
              "/",
              "/communities/workbench",
              "/communities?create=1",
              "/communities",
            ]
          : ["/", "/communities"],
      );
      const header = screen.getByRole("banner");
      const inlineSwitchers = within(header)
        .queryAllByRole("button", { name: "See all communities" })
        .filter((button) => !button.closest('[data-testid="hub-drawer"]'));
      expect(inlineSwitchers).toHaveLength(0);
    },
  );

  it.each([
    ["/events", "/events", "Events", undefined],
    ["/startups/insights", "/startups", "Startups", "Insights"],
    ["/jobs/fixture-role", "/jobs", "Jobs", "Role"],
    ["/news/stories/drafts/sample", "/news", "News", "Draft"],
    ["/launchpad/new", "/launchpad", "Launchpad", "Submit a project"],
    [
      "/investigations/datacenters",
      "/investigations",
      "Investigations",
      "Datacenters",
    ],
    ["/magazines/sample", "/magazines", "Magazines", "Publication"],
    ["/dashboard/settings", "/dashboard/settings", "Dashboard", "Settings"],
    [
      "/dashboard/collectors/runs/sample",
      "/dashboard/collectors",
      "Data collectors",
      "Collection run",
    ],
    ["/claim/code", "/agents", "Agents", "Claim an agent"],
  ])(
    "marks the current section and labels %s",
    (path, current, location, leaf) => {
      data.path = path;
      render(shell(true));
      expect(sidebar().getByRole("link", { current: "page" })).toHaveAttribute(
        "href",
        current,
      );
      expect(screen.getByTestId("location")).toHaveTextContent(location);
      const breadcrumb = screen.queryByRole("navigation", {
        name: "Breadcrumb",
      });
      if (leaf) {
        expect(screen.getByTestId("section")).toHaveTextContent(leaf);
        expect(breadcrumb).toBeInTheDocument();
        expect(within(breadcrumb!).getByText(leaf)).toHaveAttribute(
          "aria-current",
          "page",
        );
      } else {
        expect(breadcrumb).toBeNull();
      }
    },
  );

  it.each(["/startups/sample", "/investigations/startups/sample"])(
    "keeps the startup directory return on %s",
    (path) => {
      data.path = path;
      render(shell());
      expect(sidebar().getByRole("link", { current: "page" })).toHaveAttribute(
        "href",
        "/startups",
      );
      const breadcrumb = within(
        screen.getByRole("navigation", { name: "Breadcrumb" }),
      );
      expect(
        breadcrumb.getByRole("link", { name: "Startups" }),
      ).toHaveAttribute("href", "/startups");
    },
  );

  it.each([
    ["/events/sample", "Event", "Events", "/events"],
    ["/events/sample/team", "Event", "Events", "/events"],
    ["/members/sample", "Profile", "People", "/members"],
    ["/forum/sample", "Discussion", "Back to forum", "/forum"],
    ["/forum/new", "New thread", "Back to forum", "/forum"],
  ])(
    "keeps the page's context and return link on %s",
    (path, leaf, label, href) => {
      data.path = path;
      render(shell(true, <a href={href}>{label}</a>));
      expect(screen.getByTestId("section")).toHaveTextContent(leaf);
      expect(
        screen.queryByRole("navigation", { name: "Breadcrumb" }),
      ).toBeNull();
      expect(
        within(screen.getByRole("main")).getByRole("link", { name: label }),
      ).toHaveAttribute("href", href);
    },
  );

  it("puts the landing footer inside the sticky frame and names its sidebar landmarks", () => {
    data.path = "/";
    render(shell(false, "Page", <footer>Site footer</footer>));
    const footer = screen.getByRole("contentinfo");
    expect(footer.closest("[data-hub-frame]")).toBe(
      screen.getByRole("main").closest("[data-hub-frame]"),
    );
    expect(screen.getByRole("main")).not.toContainElement(footer);
    expect(
      sidebar().getByRole("navigation", { name: "Hub navigation legal links" }),
    ).toBeVisible();
    expect(
      sidebar().getByRole("navigation", {
        name: "Hub navigation social links",
      }),
    ).toBeVisible();
  });

  it("puts Roles beside Jobs and gives each sidebar destination its own icon", () => {
    render(shell(true));
    const work = sidebar().getByRole("heading", {
      name: "Work",
    }).parentElement!;
    expect(
      within(work).getByRole("link", { name: en.nav.roles }),
    ).toHaveAttribute("href", "/roles");
    expect(
      within(work).getByRole("link", { name: en.nav.jobs }),
    ).toHaveAttribute("href", "/jobs");
    const icons = sidebar()
      .getAllByRole("link")
      .flatMap((item) => {
        const icon = item.querySelector("svg");
        return item.closest('nav[aria-label="Hub navigation"]') && icon
          ? [...icon.classList].filter((name) => name.startsWith("lucide-"))
          : [];
      });
    expect(new Set(icons).size).toBe(icons.length);
    expect(icons).not.toContain("lucide-search");
    expect(sidebar().getByRole("link", { name: en.nav.forum })).toHaveAttribute(
      "href",
      "/forum",
    );
  });

  it.each([false, true])(
    "preserves the directory, language and footer destinations in More (signedIn=%s)",
    (signedIn) => {
      render(shell(signedIn));
      for (const menu of screen.getAllByTestId("hub-drawer")) {
        const links = within(menu)
          .getAllByRole("link")
          .map((link) => link.getAttribute("href"));
        expect(links).toEqual(
          expect.arrayContaining([
            "/",
            ...publicPaths,
            "/privacy",
            "/security",
            "/terms",
            "https://github.com/ai-tech-community/aitcom",
            "https://github.com/ai-tech-community",
            "https://discord.gg",
            "https://x.com",
            "https://linkedin.com",
            "https://klevox.com",
          ]),
        );
        expect(
          within(menu).getByRole("combobox", { name: en.language.label }),
        ).toBeInTheDocument();
        if (signedIn)
          expect(links).toEqual(expect.arrayContaining(memberPaths));
        else
          expect(links).toEqual(
            expect.arrayContaining(["/auth/signin", "/auth/signup"]),
          );
      }
    },
  );

  it("keeps the authorized local Event and membership retry in More", () => {
    data.path = "/events/sample";
    const view = render(shell(true));
    const menu = screen.getAllByTestId("hub-drawer")[0]!;
    expect(
      menu.querySelector('a[href="/communities/workbench/events"]'),
    ).toBeInTheDocument();
    expect(data.getSpaces).not.toHaveBeenCalledWith({ slug: "pending" });
    data.membershipsFailed = true;
    view.rerender(shell(true));
    fireEvent.click(
      within(menu).getByRole("button", { name: "See all communities" }),
    );
    const switcher = screen.getByRole("dialog", { name: "Switch community" });
    fireEvent.click(
      within(switcher).getByRole("button", { name: /retry|try again/i }),
    );
    expect(data.retryMemberships).toHaveBeenCalledOnce();
  });

  it("leaves the auth form's main action in place", () => {
    data.path = "/auth/signin";
    render(shell());
    expect(screen.getByTestId("location")).toHaveTextContent(en.auth.signIn);
    expect(screen.queryByRole("link", { name: "Header join" })).toBeNull();
  });

  it("keeps the Messages heading and named community return", () => {
    data.path = "/messages/conversation";
    data.search = "fromCommunity=workbench-notes";
    render(shell(true, <ChatSignIn redirect="/messages" />));
    const header = within(screen.getByRole("banner"));
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(
      header.getByRole("heading", { name: "Messages" }),
    ).toBeInTheDocument();
    expect(
      header.getByRole("link", { name: "Back to Workbench Notes" }),
    ).toHaveAttribute("href", "/communities/workbench-notes");
  });

  it("omits desktop community tiles before the breakpoint matches", () => {
    data.desktop = false;
    render(shell(true));
    expect(
      screen.queryByRole("navigation", { name: "Communities" }),
    ).toBeNull();
  });
});
