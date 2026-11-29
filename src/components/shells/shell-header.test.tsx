import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { InboxProvider, useInbox } from "@/components/inbox/inbox-provider";
import { InboxList } from "@/components/inbox/inbox-list";
import { ShellHeader } from "./shell-header";

vi.mock("@/i18n/navigation", () => ({
  Link: "a",
  usePathname: () => "/",
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock("@/components/language-switcher", () => ({
  LanguageSwitcher: () => null,
}));
vi.mock("@/components/inbox/messages-nav-link", () => ({
  MessagesNavLink: () => null,
}));
vi.mock("@/components/notifications/notification-bell", () => ({
  NotificationBell: () => null,
}));
// The search palette reads through React Query; this file tests the account menu.
vi.mock("./page-finder", () => ({
  PageFinder: ({ iconOnly }: { iconOnly?: boolean }) => (
    <button type="button" data-icon-only={iconOnly}>
      Search
    </button>
  ),
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "member" } } }) },
}));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => true,
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({}),
    inbox: {
      listConversations: { useQuery: () => ({}) },
      searchMembers: { useQuery: () => ({}) },
      startConversation: { useMutation: () => ({}) },
    },
  },
}));

function InboxState() {
  const { isListOpen } = useInbox();
  return isListOpen ? <InboxList /> : null;
}

it.each([true, false])(
  "keeps the overlay inbox in the account menu when signed in (%s)",
  async (signedIn) => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <InboxProvider>
          <ShellHeader
            location="Hub"
            destinations={[]}
            account={[]}
            user={signedIn ? { id: "member" } : null}
          />
          <InboxState />
        </InboxProvider>
      </NextIntlClientProvider>,
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: signedIn ? "Account" : "Account and language",
      }),
    );
    if (!signedIn) {
      expect(screen.queryByRole("button", { name: "Inbox" })).toBeNull();
      return;
    }
    expect(screen.queryByRole("region", { name: "Inbox" })).toBeNull();
    const action = screen.getByRole("button", { name: "Inbox" });
    expect(action).not.toHaveAttribute("aria-expanded");
    fireEvent.click(action);
    const list = await screen.findByRole("region", { name: "Inbox" });
    await waitFor(() => expect(list).toHaveFocus());
    expect(action).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Account" }));
    const reopen = screen.getByRole("button", { name: "Inbox" });
    expect(reopen).toHaveAttribute("aria-controls", list.id);
    fireEvent.click(reopen);
    await waitFor(() => expect(list).toHaveFocus());
  },
);

it("keeps landing guest sign-in, signup and icon search with quiet styling", () => {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <InboxProvider>
        <ShellHeader
          hub
          landing
          location=""
          destinations={[]}
          account={[]}
          user={null}
        />
      </InboxProvider>
    </NextIntlClientProvider>,
  );
  expect(screen.getByRole("link", { name: en.nav.signIn })).toHaveAttribute(
    "href",
    "/auth/signin",
  );
  const join = screen.getByRole("link", { name: en.nav.join });
  expect(join).toHaveAttribute("href", "/auth/signup");
  expect(join).toHaveAttribute("data-variant", "outline");
  expect(screen.getByRole("button", { name: "Search" })).toHaveAttribute(
    "data-icon-only",
    "true",
  );
  expect(
    screen.queryByRole("button", {
      name: en.redesign.shell.accountAndLanguage,
    }),
  ).toBeNull();
});
