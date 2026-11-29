import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { Link } from "@/i18n/navigation";
import { ChatSignIn } from "@/components/messages/chat-sign-in";
import { HubShellHeader } from "./hub-shell-header";
import type * as ShellNavigation from "./shell-navigation";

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
    sectionInNavigation,
    navigation,
    trailing,
    showGuestJoin,
  }: {
    location: string;
    leading: React.ReactNode;
    locationControl?: React.ReactNode;
    section: string;
    sectionInNavigation?: boolean;
    navigation: React.ReactNode;
    trailing: React.ReactNode;
    showGuestJoin: boolean;
  }) => (
    <header>
      {locationControl ?? location}
      {leading}
      <span data-testid="section" data-in-navigation={sectionInNavigation}>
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
  it("fits whole desktop links, keeps the active page visible and retains overflow in More", () => {
    const previousPath = data.path;
    data.path = "/investigations";
    let availableWidth = 400;
    let resizeNav: (() => void) | undefined;
    const isPrimary = (target: Element) =>
      target.tagName === "NAV" &&
      target.firstElementChild?.hasAttribute("data-nav-href");
    const measure = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        const width = isPrimary(this)
          ? availableWidth
          : this.hasAttribute("data-nav-href")
            ? 120
            : 0;
        return new DOMRect(0, 0, width);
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
      expect(
        primary.querySelector('a[href="/investigations"]'),
      ).not.toHaveClass("invisible");
      expect(primary.querySelector('a[href="/jobs"]')).toHaveClass("invisible");
      const more = screen.getAllByTestId("hub-drawer")[0]!;
      expect(within(more).getByRole("link", { name: /Jobs/ })).toHaveAttribute(
        "href",
        "/jobs",
      );
      expect(screen.getByTestId("section")).toHaveAttribute(
        "data-in-navigation",
        "true",
      );
      availableWidth = 1_000;
      expect(resizeNav).toBeDefined();
      act(() => resizeNav?.());
      expect(primary.querySelector('a[href="/jobs"]')).not.toHaveClass(
        "invisible",
      );
    } finally {
      data.path = previousPath;
      measure.mockRestore();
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
    },
  );

  it("keeps Hub Events active and links to a permitted local Events space", () => {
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
