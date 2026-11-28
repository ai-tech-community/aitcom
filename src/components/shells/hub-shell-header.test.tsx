import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { Link } from "@/i18n/navigation";
import { ChatSignIn } from "@/components/messages/chat-sign-in";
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
      getMyCommunities: { useQuery: () => ({ data: undefined }) },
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
    navigation,
    trailing,
  }: {
    location: string;
    leading: React.ReactNode;
    locationControl?: React.ReactNode;
    section: string;
    navigation: React.ReactNode;
    trailing: React.ReactNode;
  }) => (
    <header>
      {locationControl ?? location}
      {leading}
      <span data-testid="section">{section}</span>
      {navigation}
      {trailing}
    </header>
  ),
}));
vi.mock("./shell-navigation", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./shell-navigation")>();
  return {
    ...actual,
    ShellDrawer: ({
      children,
    }: {
      children: (close: () => void) => React.ReactNode;
    }) => <div>{children(() => undefined)}</div>,
  };
});

describe("Hub shell header", () => {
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
    expect(
      header.getByRole("link", { name: "Back to Workbench Notes" }),
    ).toHaveAttribute("href", "/communities/workbench-notes");
    expect(header.getByTestId("section")).toBeEmptyDOMElement();
  } finally {
    data.path = previousPath;
    data.search = "";
  }
});
