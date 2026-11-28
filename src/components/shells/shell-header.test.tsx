import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { InboxProvider, useInbox } from "@/components/inbox/inbox-provider";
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
vi.mock("@/server/better-auth/client", () => ({ authClient: {} }));

function InboxState() {
  const { isListOpen } = useInbox();
  return (
    <output aria-label="Inbox list state">
      {isListOpen ? "Open" : "Closed"}
    </output>
  );
}

it.each([true, false])(
  "keeps the overlay inbox in the account menu when signed in (%s)",
  (signedIn) => {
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
    expect(screen.getByLabelText("Inbox list state")).toHaveTextContent(
      "Closed",
    );
    fireEvent.click(screen.getByRole("button", { name: "Inbox" }));
    expect(screen.getByLabelText("Inbox list state")).toHaveTextContent("Open");
  },
);
