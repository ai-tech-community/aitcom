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
  search: "",
  spaces: [
    { data: [{ builtinSurface: "events", slug: "events" }] },
    { isError: true, data: [{ builtinSurface: "events", slug: "events" }] },
    { data: [{ builtinSurface: "forum", slug: "forum" }] },
  ],
  getSpaces: vi.fn(),
  membershipsFailed: false,
  refetchMemberships: vi.fn(),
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
          refetch: data.refetchMemberships,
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
    navigation,
    account,
    accountItemDetail,
    accountUtilities,
  }: {
    location: string;
    leading: React.ReactNode;
    locationControl?: React.ReactNode;
    section: string;
    trailing: React.ReactNode;
    showGuestJoin: boolean;
    navigation: React.ReactNode;
    account: { href: string; label: string }[];
    accountItemDetail: (item: {
      href: string;
      label: string;
    }) => React.ReactNode;
    accountUtilities: (close: () => void) => React.ReactNode;
  }) => (
    <header>
      <span data-testid="location">{locationControl ?? location}</span>
      {leading}
      <span data-testid="section">{section}</span>
      {navigation}
      <div data-testid="avatar-menu">
        {account.map(({ href, label }) => (
          <div key={href}>
            <Link href={href}>{label}</Link>
            {accountItemDetail({ href, label })}
          </div>
        ))}
        {accountUtilities(() => undefined)}
      </div>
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
      trigger,
    }: {
      children: (close: () => void) => React.ReactNode;
      trigger: React.ReactNode;
    }) => (
      <>
        {trigger}
        <div data-testid="hub-drawer">{children(() => undefined)}</div>
      </>
    ),
  };
});

beforeEach(() => {
  data.path = "/events";
  data.search = "";
  data.membershipsFailed = false;
  data.getSpaces.mockClear();
  data.refetchMemberships.mockClear();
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
  "/dashboard",
  "/dashboard/communities",
  "/dashboard/events",
  "/dashboard/settings",
  "/dashboard/payments",
  "/dashboard/onboarding",
  "/dashboard/agent",
  "/dashboard/jobs",
  "/dashboard/collectors",
];
const sitePaths = [
  "/about",
  "/contact",
  "/developers",
  "/privacy",
  "/security",
  "/terms",
  "https://github.com/ai-tech-community",
  "https://discord.gg",
  "https://x.com",
  "https://linkedin.com",
  "https://klevox.com",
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

function shell(signedIn = false, children: React.ReactNode = "Page") {
  return (
    <NextIntlClientProvider locale="en" messages={en}>
      <HubShell
        initialUser={signedIn ? { id: "viewer" } : null}
        initialMemberships={signedIn ? memberships : []}
      >
        {children}
      </HubShell>
    </NextIntlClientProvider>
  );
}

function topMenu() {
  return within(document.querySelector<HTMLElement>("[data-hub-top-menu]")!);
}

describe("Hub frame", () => {
  it.each([false, true])(
    "renders authorized public Hub destinations before hydration (signedIn=%s)",
    (signedIn) => {
      const html = renderToString(shell(signedIn));
      const doc = new DOMParser().parseFromString(html, "text/html");
      const footer = doc.querySelector("footer[data-hub-links-footer]")!;
      const hrefs = [...footer.querySelectorAll("a[href]")].map((link) =>
        link.getAttribute("href"),
      );
      expect(hrefs.sort()).toEqual(["/", ...publicPaths, ...sitePaths].sort());
    },
  );

  it.each([false, true])(
    "renders the slim header without rails (signedIn=%s)",
    (signedIn) => {
      const html = renderToString(shell(signedIn));
      const doc = new DOMParser().parseFromString(html, "text/html");
      expect(
        doc.querySelector("[data-hub-sidebar], [data-community-rail]"),
      ).toBeNull();
      const top = doc.querySelector("[data-hub-top-menu]")!;
      expect(
        [...top.querySelectorAll("a, button")].map((item) => item.textContent),
      ).toEqual(["Discover", "Events", "Magazines", "Read", "Work"]);
      expect(doc.querySelectorAll("main")).toHaveLength(1);
    },
  );

  it.each([
    ["/events", "/events", "Events", undefined],
    ["/startups/insights", "/startups", "Startups", undefined],
    ["/jobs/fixture-role", "/jobs", "Jobs", "Role"],
    ["/news/stories/drafts/sample", "/news", "News", "Draft"],
    ["/launchpad/new", "/launchpad", "Launchpad", "Submit a project"],
    ["/launchpad/sample", "/launchpad", "Launchpad", "Project"],
    ["/portfolio/sample", "/portfolio", "Portfolios", "Portfolio"],
    [
      "/investigations/datacenters",
      "/investigations",
      "Investigations",
      "Datacenters",
    ],
    ["/magazines/sample", "/magazines", "Magazines", "Publication"],
    [
      "/dashboard/communities",
      "/dashboard/communities",
      "Dashboard",
      "My communities",
    ],
    ["/dashboard/settings", "/dashboard/settings", "Dashboard", "Settings"],
    [
      "/dashboard/collectors/runs/sample",
      "/dashboard/collectors",
      "Data collectors",
      "Collection run",
    ],
    ["/claim/code", "/agents", "Agents", "Claim an agent"],
  ])(
    "marks the current section and labels %s without a second breadcrumb",
    (path, current, location, leaf) => {
      data.path = path;
      render(shell(true));
      const drawer = within(screen.getAllByTestId("hub-drawer")[0]!);
      if (publicPaths.includes(current)) {
        expect(drawer.getByRole("link", { current: "page" })).toHaveAttribute(
          "href",
          current,
        );
      }
      expect(screen.getByTestId("location")).toHaveTextContent(location);
      if (leaf) {
        expect(screen.getByTestId("section")).toHaveTextContent(leaf);
      } else {
        expect(screen.getByTestId("section")).toBeEmptyDOMElement();
      }
      expect(
        within(screen.getByRole("main")).queryByRole("navigation", {
          name: "Breadcrumb",
        }),
      ).toBeNull();
    },
  );

  it("keeps one article trail with a Blog return link", () => {
    data.path = "/blog/field-notes";
    render(shell());
    expect(screen.getByTestId("section")).toHaveTextContent("Article");
    expect(
      screen
        .getAllByRole("link", { name: "Blog" })
        .some((link) => link.getAttribute("href") === "/blog"),
    ).toBe(true);
    expect(screen.queryByRole("navigation", { name: "Breadcrumb" })).toBeNull();
  });

  it.each([
    ["/blog/write", "/blog", "Blog"],
    ["/blog/edit/field-notes", "/blog", "Blog"],
    ["/launchpad/new", "/launchpad", "Launchpad"],
    ["/launchpad/sample/edit", "/launchpad", "Launchpad"],
  ])(
    "keeps the editor's return link in the header on %s",
    (path, href, label) => {
      data.path = path;
      render(shell(true));
      const location = within(screen.getByTestId("location"));
      expect(location.getByRole("link", { name: label })).toHaveAttribute(
        "href",
        href,
      );
      expect(
        screen.queryByRole("navigation", { name: "Breadcrumb" }),
      ).toBeNull();
    },
  );

  it.each(["/startups/sample", "/investigations/startups/sample"])(
    "shows the company breadcrumb only in the header on %s",
    (path) => {
      data.path = path;
      render(shell());
      expect(topMenu().getByRole("button", { name: "Work" })).toHaveAttribute(
        "aria-current",
        "true",
      );
      expect(screen.getByTestId("section")).toHaveTextContent("Company");
      expect(
        screen.queryByRole("navigation", { name: "Breadcrumb" }),
      ).toBeNull();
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

  it("keeps the landing footer as a full-width sibling of the page", () => {
    data.path = "/";
    render(
      shell(
        false,
        <>
          <main>Page</main>
          <footer>Site footer</footer>
        </>,
      ),
    );
    const footer = screen.getByRole("contentinfo");
    expect(footer.parentElement).toBe(screen.getByRole("main").parentElement);
    expect(footer.parentElement).toHaveAttribute("data-hub-landing");
    expect(footer.parentElement).not.toHaveAttribute("data-app-frame");
    expect(screen.getByRole("main")).not.toContainElement(footer);
    expect(footer).not.toHaveAttribute("data-hub-links-footer");
    const bottom = document.querySelector<HTMLElement>(
      "[data-shell-mobile-nav]",
    )!;
    expect(bottom.parentElement).toBe(footer.parentElement);
    expect(
      Array.from(bottom.querySelectorAll(":scope > a"), (link) =>
        link.getAttribute("href"),
      ),
    ).toEqual(["/communities", "/events", "/messages"]);
    expect(
      within(bottom).getByRole("button", { name: en.nav.more }),
    ).toBeVisible();
    const drawer = within(
      within(screen.getByRole("banner")).getByTestId("hub-drawer"),
    );
    expect(drawer.getByRole("link", { name: en.nav.messages })).toHaveAttribute(
      "href",
      "/auth/signin?redirect=%2Fen%2Fmessages",
    );
  });

  it("labels landing footer, drawer, and avatar landmarks distinctly", () => {
    data.path = "/";
    render(
      shell(
        true,
        <>
          <main>Page</main>
          <footer>
            <nav aria-label="Legal" />
            <nav aria-label="Connect" />
          </footer>
        </>,
      ),
    );
    expect(screen.getAllByRole("navigation", { name: "Legal" })).toHaveLength(
      1,
    );
    expect(screen.getAllByRole("navigation", { name: "Connect" })).toHaveLength(
      1,
    );
    const avatar = within(screen.getByTestId("avatar-menu"));
    expect(
      avatar.getByRole("navigation", { name: en.redesign.hubSlim.avatarLegal }),
    ).toBeVisible();
    expect(
      avatar.getByRole("navigation", {
        name: en.redesign.hubSlim.avatarConnect,
      }),
    ).toBeVisible();
  });

  it("retries the existing membership query from Your communities", () => {
    data.membershipsFailed = true;
    render(shell(true));
    const avatar = within(screen.getByTestId("avatar-menu"));
    const communities = avatar.getByRole("link", { name: "Your communities" });
    const retry = avatar.getByRole("button", {
      name: en.redesign.hubSlim.retryMemberships,
    });
    expect(communities).toHaveAttribute("href", "/dashboard/communities");
    expect(communities.parentElement).toContainElement(retry);
    fireEvent.click(retry);
    expect(data.refetchMemberships).toHaveBeenCalledExactlyOnceWith();
  });

  it("groups the drawer into Discover, Read, and Work and moves focus between groups", () => {
    render(shell());
    const drawer = within(screen.getAllByTestId("hub-drawer")[0]!);
    const menu = within(
      drawer.getByRole("navigation", { name: en.redesign.shell.hubNavigation }),
    );
    expect(
      menu.getAllByRole("heading").map((heading) => heading.textContent),
    ).toEqual([
      expect.stringContaining("Discover"),
      expect.stringContaining("Read"),
      expect.stringContaining("Work"),
    ]);
    const signUp = menu.getByRole("link", { name: en.nav.join });
    const news = menu.getByRole("link", { name: en.nav.news });
    signUp.focus();
    fireEvent.keyDown(signUp, { key: "ArrowDown" });
    expect(news).toHaveFocus();
    fireEvent.keyDown(news, { key: "ArrowUp" });
    expect(signUp).toHaveFocus();
    fireEvent.keyDown(signUp, { key: "End" });
    expect(drawer.getByRole("link", { name: /Klevox/i })).toHaveFocus();
  });

  it("uses a keyboard-operated Work menu and keeps Jobs beside Roles", async () => {
    data.path = "/jobs";
    render(shell(true));
    const trigger = topMenu().getByRole("button", { name: "Work" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveAttribute("aria-current", "true");
    trigger.focus();
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    const menu = await screen.findByRole("menu", { name: "Work" });
    const jobs = within(menu).getByRole("menuitem", { name: "Jobs" });
    expect(jobs).toHaveAttribute("href", "/jobs");
    expect(jobs).toHaveAttribute("aria-current", "page");
    expect(
      within(menu).getByRole("menuitem", { name: en.nav.roles }),
    ).toHaveAttribute("href", "/roles");
    expect(within(menu).getByText(en.nav.descriptions.jobs)).toBeVisible();
    fireEvent.keyDown(jobs, { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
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
        if (signedIn) expect(links).toContain("/dashboard/communities");
        else
          expect(links).toEqual(
            expect.arrayContaining(["/auth/signin", "/auth/signup"]),
          );
      }
      const account = within(screen.getByTestId("avatar-menu"))
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"));
      if (signedIn)
        expect(account).toEqual(expect.arrayContaining(memberPaths));
      expect(account).not.toContain("/messages");
      expect(account).not.toContain("/dashboard/notifications");
    },
  );

  it("keeps the authorized local Event and excludes pending memberships", () => {
    data.path = "/events/sample";
    render(shell(true));
    const menu = screen.getAllByTestId("hub-drawer")[0]!;
    expect(
      menu.querySelector('a[href="/communities/workbench/events"]'),
    ).toBeInTheDocument();
    expect(data.getSpaces).not.toHaveBeenCalledWith({ slug: "pending" });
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
});
