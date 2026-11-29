import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { Link } from "@/i18n/navigation";
import { ChatSignIn } from "@/components/messages/chat-sign-in";
import type * as ShellNavigation from "./shell-navigation";
import { HubShellHeader } from "./hub-shell-header";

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
    currentSection,
    navigation,
    trailing,
    showGuestJoin,
  }: {
    location: string;
    leading: React.ReactNode;
    locationControl?: React.ReactNode;
    section: string;
    currentSection?: boolean;
    navigation: React.ReactNode;
    trailing: React.ReactNode;
    showGuestJoin: boolean;
  }) => (
    <header>
      {locationControl ?? location}
      {leading}
      <span
        data-testid="section"
        aria-current={currentSection ? "page" : undefined}
      >
        {section}
      </span>
      {navigation}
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

describe("Hub shell header", () => {
  it("renders direct links to every Hub destination before hydration", () => {
    const html = renderToString(
      <NextIntlClientProvider locale="en" messages={en}>
        <HubShellHeader initialUser={null} initialMemberships={[]} />
      </NextIntlClientProvider>,
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    const nav = doc.querySelector("[data-hub-priority-nav]");
    expect(nav).toBeTruthy();
    for (const path of [
      "/communities",
      "/events",
      "/jobs",
      "/news",
      "/investigations",
    ]) {
      expect(nav!.querySelector(`a[href="${path}"]`)).not.toBeNull();
    }
    expect(nav!.querySelector("a:not(.invisible)")).not.toBeNull();
  });
  it("fits whole desktop links, keeps the active page visible and retains overflow in More", () => {
    const previousPath = data.path;
    data.path = "/investigations";
    let availableWidth = 400;
    let resizeNav: (() => void) | undefined;
    const isPrimary = (target: Element) =>
      target.hasAttribute("data-hub-priority-nav");
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockImplementation(() => availableWidth);
    const measure = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (
          this.tagName !== "A" ||
          !isPrimary(this.parentElement!.closest("nav") ?? this)
        ) {
          return new DOMRect(0, 0, 0);
        }
        const index = Array.from(this.parentElement!.children).indexOf(this);
        return new DOMRect(index * 120, 0, 120);
      });
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(private readonly onResize: () => void) {}
        observe(target: Element) {
          if (isPrimary(target)) resizeNav = this.onResize;
        }
        disconnect() {
          if (resizeNav === this.onResize) resizeNav = undefined;
        }
      },
    );
    try {
      render(
        <NextIntlClientProvider locale="en" messages={en}>
          <HubShellHeader
            initialUser={{ id: "viewer" }}
            initialMemberships={[]}
          />
        </NextIntlClientProvider>,
      );
      const primary = screen.getAllByRole("navigation", {
        name: "Hub navigation",
      })[0]!;
      expect(
        within(primary).getByRole("link", { name: "Investigations" }),
      ).toHaveAttribute("aria-current", "page");
      expect(within(primary).queryByRole("link", { name: "Jobs" })).toBeNull();
      const more = screen.getAllByTestId("hub-drawer")[0]!;
      expect(within(more).getByRole("link", { name: /Jobs/ })).toHaveAttribute(
        "href",
        "/jobs",
      );
      expect(screen.getByTestId("section")).toBeEmptyDOMElement();
      availableWidth = 1_000;
      expect(resizeNav).toBeDefined();
      act(() => resizeNav?.());
      expect(within(primary).getByRole("link", { name: "Jobs" })).toBeVisible();
    } finally {
      data.path = previousPath;
      measure.mockRestore();
      clientWidth.mockRestore();
      vi.unstubAllGlobals();
    }
  });

  it.each([false, true])(
    "labels the switcher in mobile More with no usable memberships (failed=%s)",
    (failed) => {
      data.membershipsFailed = failed;
      try {
        render(
          <NextIntlClientProvider locale="en" messages={en}>
            <HubShellHeader
              initialUser={{ id: "viewer" }}
              initialMemberships={[]}
            />
          </NextIntlClientProvider>,
        );
        expect(
          screen.queryByRole("navigation", { name: "My communities" }),
        ).toBeNull();
        const mobileMenu = screen.getAllByTestId("hub-drawer").at(-1)!;
        const seeAll = within(mobileMenu).getByRole("button", {
          name: "See all communities",
        });
        const heading = within(mobileMenu).getByRole("heading", {
          name: "My communities",
        });
        expect(heading.compareDocumentPosition(seeAll)).toBe(
          Node.DOCUMENT_POSITION_FOLLOWING,
        );
        fireEvent.click(seeAll);
        expect(
          screen.getByRole("dialog", { name: "Switch community" }),
        ).toBeInTheDocument();
        if (failed) {
          fireEvent.click(
            screen.getByRole("button", { name: /retry|try again/i }),
          );
          expect(data.retryMemberships).toHaveBeenCalledOnce();
        }
      } finally {
        data.membershipsFailed = false;
        data.retryMemberships.mockClear();
      }
    },
  );

  it("has a single top-level heading on the signed-out Messages page", () => {
    const previousPath = data.path;
    data.path = "/messages";
    try {
      render(
        <NextIntlClientProvider locale="en" messages={en}>
          <HubShellHeader initialUser={null} initialMemberships={[]} />
          <ChatSignIn redirect="/messages" />
        </NextIntlClientProvider>,
      );
      expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        "Messages",
      );
      expect(screen.getByRole("heading", { level: 2 })).toHaveTextContent(
        "Sign in to see your messages",
      );
    } finally {
      data.path = previousPath;
    }
  });

  it.each([
    ["signin", en.auth.signIn],
    ["signup", en.auth.signUp],
    ["forgot-password", en.auth.forgotPasswordTitle],
    ["reset-password", en.auth.resetPasswordTitle],
  ])(
    "shows the page label and leaves the primary action to /auth/%s",
    (route, label) => {
      const path = data.path;
      data.path = `/auth/${route}`;
      render(
        <NextIntlClientProvider locale="en" messages={en}>
          <HubShellHeader initialUser={null} initialMemberships={[]} />
        </NextIntlClientProvider>,
      );
      data.path = path;
      expect(screen.getByTestId("section")).toHaveTextContent(label);
      expect(screen.queryByRole("link", { name: "Header join" })).toBeNull();
      expect(
        within(screen.getAllByTestId("hub-drawer")[0]!).getByRole("link", {
          name: en.nav.join,
        }),
      ).toHaveAttribute("href", "/auth/signup");
    },
  );

  it("keeps overflow destinations reachable through More", () => {
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValue(100);
    const rect = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        return {
          left: 0,
          width: this.textContent === "Discover" ? 90 : 120,
        } as DOMRect;
      });
    try {
      render(
        <NextIntlClientProvider locale="en" messages={en}>
          <HubShellHeader initialUser={null} initialMemberships={[]} />
        </NextIntlClientProvider>,
      );
      const [primary] = screen.getAllByRole("navigation", {
        name: "Hub navigation",
      });
      expect(
        within(primary!).queryByRole("link", { name: "Investigations" }),
      ).toBeNull();
      expect(
        screen
          .getAllByRole("link", { name: en.nav.investigations })
          .every((link) => link.getAttribute("href") === "/investigations"),
      ).toBe(true);
    } finally {
      rect.mockRestore();
      clientWidth.mockRestore();
    }
  });

  it("keeps Hub Events active and links to a permitted local Events space", () => {
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValueOnce(1200);
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <HubShellHeader
          initialUser={{ id: "viewer" }}
          initialMemberships={[
            {
              slug: "workbench",
              name: "Workbench",
              role: "member",
              status: "active",
            },
            { slug: "failed", name: "Stale", role: "member", status: "active" },
            {
              slug: "archived",
              name: "Archived",
              role: "member",
              status: "active",
            },
            {
              slug: "pending",
              name: "Pending",
              role: "member",
              status: "pending_approval",
            },
          ]}
        />
      </NextIntlClientProvider>,
    );
    const [primary] = screen.getAllByRole("navigation", {
      name: "Hub navigation",
    });
    expect(
      within(primary!).getByRole("link", { name: "Events" }),
    ).toHaveAttribute("aria-current", "page");
    expect(screen.getByTestId("section")).toHaveTextContent("Events");
    const hrefs = within(screen.getByRole("banner"))
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(hrefs).toContain("/communities/workbench/events");
    expect(hrefs).toContain("/communities/workbench");
    clientWidth.mockRestore();
    expect(hrefs).not.toContain("/communities/failed/events");
    expect(hrefs).not.toContain("/communities/archived/events");
    expect(screen.getAllByRole("link", { name: "Messages" })).toHaveLength(1);
    expect(data.getSpaces).not.toHaveBeenCalledWith({ slug: "pending" });
  });
});

it("uses the full Messages title and named return link on a conversation deep link", () => {
  const previousPath = data.path;
  data.path = "/messages/dm";
  data.search = "fromCommunity=workbench-notes";
  try {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <HubShellHeader
          initialUser={{ id: "viewer" }}
          initialMemberships={[]}
        />
      </NextIntlClientProvider>,
    );
    const header = within(screen.getByRole("banner"));
    expect(
      header.getByRole("heading", { name: "Messages" }),
    ).toBeInTheDocument();
    const returnLink = header.getByRole("link", {
      name: "Back to Workbench Notes",
    });
    expect(returnLink).toHaveAttribute("href", "/communities/workbench-notes");
    expect(within(returnLink).getByText("Workbench Notes")).toHaveClass(
      "sm:hidden",
    );
    expect(header.getByTestId("section")).toBeEmptyDOMElement();
  } finally {
    data.path = previousPath;
    data.search = "";
  }
});

it.each([
  ["/blog/write", "Write an article"],
  ["/startups", "Startups", "Startups"],
  ["/startups/insights", "Insights", "Startups"],
  ["/jobs/fixture-role", "Role", "Jobs"],
  ["/news/stories/drafts/sample", "Draft", "News"],
  ["/launchpad/new", "Submit a project", "Launchpad"],
  ["/investigations/datacenters", "Datacenters", "Investigations"],
  ["/sponsors", "Sponsors"],
  ["/agents", "Agents"],
  ["/guides/agent-ready-community", "Guide"],
  ["/collectors/about", "About collectors"],
  ["/setup", "Setup"],
  ["/dashboard/collectors/runs/sample", "Collection run"],
])(
  "places %s in the breadcrumb without replacing the active menu item",
  (path, label, owner?: string) => {
    const clientWidth = vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValueOnce(1200);
    const previousPath = data.path;
    data.path = path;
    try {
      render(
        <NextIntlClientProvider locale="en" messages={en}>
          <HubShellHeader
            initialUser={{ id: "viewer" }}
            initialMemberships={[]}
          />
        </NextIntlClientProvider>,
      );
      const breadcrumb = screen.getByRole("navigation", { name: "Breadcrumb" });
      expect(within(breadcrumb).getByText(label)).toHaveAttribute(
        "aria-current",
        "page",
      );
      expect(
        within(breadcrumb).getByRole("link", { name: "AIT Hub" }),
      ).toHaveAttribute("href", "/");
      expect(breadcrumb.querySelectorAll("[aria-current=page]")).toHaveLength(
        1,
      );
      const hrefs = within(breadcrumb)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href"));
      expect(hrefs).not.toContain("/guides");
      expect(hrefs).not.toContain("/collectors");
      expect(screen.getByTestId("section")).toBeEmptyDOMElement();
      if (owner) {
        const [tabs] = screen.getAllByRole("navigation", {
          name: "Hub navigation",
        });
        expect(
          within(tabs!).getByRole("link", { name: owner }),
        ).toHaveAttribute("aria-current", "page");
      }
    } finally {
      data.path = previousPath;
      clientWidth.mockRestore();
    }
  },
);

it.each([
  [
    "Launchpad",
    [
      "/launchpad",
      "/launchpad/new",
      "/launchpad/project",
      "/launchpad/project/edit",
    ],
  ],
  ["Ideas", ["/ideas"]],
  ["Jobs", ["/jobs", "/jobs/role"]],
  ["Job tracker", ["/dashboard/jobs"]],
  ["Roles", ["/roles"]],
  [
    "News",
    [
      "/news",
      "/news/stories",
      "/news/stories/story",
      "/news/stories/contribute",
      "/news/stories/drafts",
      "/news/stories/drafts/id",
      "/news/stories/manage",
    ],
  ],
  [
    "Blog",
    [
      "/blog",
      "/blog/article",
      "/blog/write",
      "/blog/edit/article",
      "/blog/my-articles",
    ],
  ],
  ["Agents", ["/agents", "/claim/code"]],
  ["My agent", ["/dashboard/agent"]],
  ["Setup", ["/setup"]],
  [
    "Guides",
    [
      "/guides/agent-ready-community",
      "/guides/mcp-registry-vs-community-hub",
      "/guides/register-agent-mcp",
    ],
  ],
  [
    "Investigations",
    [
      "/investigations",
      "/investigations/awesome-ai-oss",
      "/investigations/awesome-ai-oss/insights",
      "/investigations/awesome-ai-oss/review",
      "/investigations/datacenters",
      "/investigations/datacenters/energy-growth",
      "/investigations/datacenters/market-power",
      "/investigations/datacenters/red-flags",
      "/investigations/datacenters/method",
      "/investigations/datacenters/site",
      "/investigations/operators/operator",
      "/investigations/startups/company",
      "/investigations/suppliers/supplier",
    ],
  ],
  [
    "Startups",
    [
      "/startups",
      "/startups/company",
      "/startups/ai-tools-list",
      "/startups/claim",
      "/startups/insights",
      "/startups/submit",
    ],
  ],
  [
    "Data collectors",
    [
      "/collectors/about",
      "/dashboard/collectors",
      "/dashboard/collectors/new/feed-items",
      "/dashboard/collectors/opt-outs",
      "/dashboard/collectors/runs",
      "/dashboard/collectors/runs/id",
    ],
  ],
  ["Sponsors", ["/sponsors"]],
] as const)(
  "marks %s current on every route in its Hub section",
  (label, paths) => {
    const width = vi
      .spyOn(HTMLElement.prototype, "clientWidth", "get")
      .mockReturnValue(1200);
    const previousPath = data.path;
    const header = () => (
      <NextIntlClientProvider locale="en" messages={en}>
        <HubShellHeader
          initialUser={{ id: "viewer" }}
          initialMemberships={[]}
        />
      </NextIntlClientProvider>
    );
    try {
      data.path = paths[0];
      const view = render(header());
      for (const path of paths) {
        data.path = path;
        view.rerender(header());
        const nav = view.container.querySelector("[data-hub-priority-nav]")!;
        const current = nav.querySelectorAll("[aria-current=page]");
        expect(current).toHaveLength(1);
        expect(current[0]).toHaveTextContent(label);
      }
    } finally {
      data.path = previousPath;
      width.mockRestore();
    }
  },
);
