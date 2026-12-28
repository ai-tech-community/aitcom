import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { InfiniteData } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { useSyncExternalStore } from "react";
import { beforeEach, expect, it, vi } from "vitest";

import messages from "../../../messages/en.json";
import { ConfirmProvider } from "@/components/confirm-dialog";
import type { RouterOutputs } from "@/trpc/react";
import { NotificationInbox } from "./notification-inbox";
import type { Notice } from "./notification-groups";

type List = InfiniteData<RouterOutputs["notifications"]["list"]>;

const mock = vi.hoisted(() => ({
  count: 2,
  markRead: vi.fn(),
  markUnread: vi.fn(),
  remove: vi.fn(),
  clearRead: vi.fn(),
  clearAll: vi.fn(),
  listInvalidate: vi.fn(),
  countInvalidate: vi.fn(),
  fetchNextPage: vi.fn(),
  error: vi.fn(),
}));

let data: List;
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

vi.mock("sonner", () => ({ toast: { error: mock.error } }));
vi.mock("@/i18n/navigation", () => ({
  Link: (props: React.ComponentProps<"a">) => <a {...props} />,
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({
      notifications: {
        list: {
          cancel: async () => undefined,
          invalidate: mock.listInvalidate,
          setInfiniteData: (
            _input: unknown,
            update: (current: List) => List,
          ) => {
            data = update(data);
            listeners.forEach((notify) => notify());
          },
        },
        unreadCount: { invalidate: mock.countInvalidate },
      },
    }),
    notifications: {
      list: {
        useInfiniteQuery: function useInfiniteQuery() {
          const current = useSyncExternalStore(subscribe, () => data);
          return {
            data: current,
            hasNextPage: !!current.pages.at(-1)?.nextCursor,
            fetchNextPage: mock.fetchNextPage,
          };
        },
      },
      unreadCount: { useQuery: () => ({ data: { count: mock.count } }) },
      markRead: { useMutation: () => ({ mutateAsync: mock.markRead }) },
      markUnread: { useMutation: () => ({ mutateAsync: mock.markUnread }) },
      delete: { useMutation: () => ({ mutateAsync: mock.remove }) },
      deleteAllRead: { useMutation: () => ({ mutateAsync: mock.clearRead }) },
      deleteAll: { useMutation: () => ({ mutateAsync: mock.clearAll }) },
    },
  },
}));

function notice(id: string, fields: Partial<Notice> = {}): Notice {
  return {
    id,
    userId: "viewer",
    communityId: null,
    title: `Notice ${id}`,
    content: `Details for ${id}`,
    type: "event_reminder",
    metadata: { eventSlug: id },
    createdAt: new Date("2026-11-28"),
    readAt: null,
    ...fields,
  };
}

function showInbox(compact = false) {
  render(
    <NextIntlClientProvider locale="en" messages={messages} timeZone="UTC">
      <ConfirmProvider>
        <NotificationInbox onClose={compact ? vi.fn() : undefined} />
      </ConfirmProvider>
    </NextIntlClientProvider>,
  );
}

async function selectDelete(row: HTMLElement) {
  const trigger = within(row).getByRole("button", {
    name: "Notification actions",
  });
  trigger.focus();
  fireEvent.keyDown(trigger, { key: "Enter" });
  const item = await screen.findByRole("menuitem", { name: "Delete" });
  await waitFor(() => expect(item).toHaveFocus());
  fireEvent.keyDown(item, { key: "Enter" });
}

beforeEach(() => {
  vi.clearAllMocks();
  mock.count = 2;
  mock.remove.mockReset().mockResolvedValue(undefined);
  mock.markRead.mockReset().mockResolvedValue(undefined);
  mock.markUnread.mockReset().mockResolvedValue(undefined);
  mock.clearRead.mockReset().mockResolvedValue(undefined);
  data = {
    pages: [
      { notifications: [notice("one"), notice("two")], nextCursor: null },
    ],
    pageParams: [null],
  };
});

it("opens the event from a canceled agenda meeting", () => {
  data.pages[0]!.notifications = [
    notice("canceled", {
      type: "event_agenda_cancelled",
      metadata: { eventId: 12, eventSlug: "community-breakfast" },
    }),
  ];
  showInbox(true);
  expect(screen.getByRole("link", { name: "Notice canceled" })).toHaveAttribute(
    "href",
    "/events/community-breakfast",
  );
});

it.each([
  ["one", "two"],
  ["two", "one"],
])(
  "moves focus after keyboard deletion of %s to %s",
  async (removed, remaining) => {
    showInbox(true);
    const row = screen
      .getByRole("link", { name: `Notice ${removed}` })
      .closest("li")!;
    await selectDelete(row);
    await waitFor(() => {
      expect(row).not.toBeInTheDocument();
      expect(
        screen.getByRole("link", { name: `Notice ${remaining}` }),
      ).toHaveFocus();
    });
    expect(mock.remove).toHaveBeenCalledWith({ id: removed });
    expect(mock.listInvalidate).not.toHaveBeenCalled();
    expect(mock.countInvalidate).toHaveBeenCalledTimes(1);
  },
);

it("focuses the notifications heading when the last row is deleted", async () => {
  data.pages[0]!.notifications = [notice("one")];
  showInbox(true);
  const row = screen.getByRole("link", { name: "Notice one" }).closest("li")!;
  await selectDelete(row);
  await waitFor(() =>
    expect(
      screen.getByRole("heading", { name: "Notifications" }),
    ).toHaveFocus(),
  );
});

it("keeps one link for a compact row destination and preserves its label", () => {
  showInbox(true);
  const row = screen.getByRole("link", { name: "Notice one" }).closest("li")!;
  expect(within(row).getAllByRole("link")).toHaveLength(1);
  expect(within(row).getByText("Open event")).toBeVisible();
});

it("shows the unread empty state without scanning when the count is zero", () => {
  data.pages[0]!.nextCursor = "older";
  mock.count = 0;
  showInbox();
  fireEvent.click(screen.getByRole("button", { name: "Unread" }));
  expect(screen.getByText("No unread notifications")).toBeVisible();
  expect(mock.fetchNextPage).not.toHaveBeenCalled();
});

it("keeps older pages reachable when clearing read empties the cached pages", async () => {
  data.pages[0] = {
    notifications: [notice("one", { readAt: new Date("2026-11-28") })],
    nextCursor: "older",
  };
  showInbox();
  const actions = screen.getByRole("button", { name: "Inbox actions" });
  actions.focus();
  fireEvent.keyDown(actions, { key: "Enter" });
  const clearRead = await screen.findByRole("menuitem", { name: "Clear read" });
  await waitFor(() => expect(clearRead).toHaveFocus());
  fireEvent.keyDown(clearRead, { key: "Enter" });
  const confirm = await screen.findByRole("alertdialog");
  fireEvent.click(within(confirm).getByRole("button", { name: "Clear" }));
  const continueButton = await screen.findByRole("button", {
    name: "Keep looking",
  });
  expect(mock.fetchNextPage).not.toHaveBeenCalled();
  expect(data.pages[0]?.nextCursor).toBe("older");
  fireEvent.click(continueButton);
  expect(mock.fetchNextPage).toHaveBeenCalledWith({ cancelRefetch: false });
  expect(mock.listInvalidate).not.toHaveBeenCalled();
});

it("patches the affected cached page for read and unread, keeping the cursor", async () => {
  data = {
    pages: [
      { notifications: [notice("one")], nextCursor: "older" },
      { notifications: [notice("two")], nextCursor: "oldest" },
    ],
    pageParams: [null, "older"],
  };
  showInbox(true);
  // Re-query the row each step: patching the cache can re-render it.
  const row = () =>
    screen.getByRole("link", { name: "Notice two" }).closest("li")!;
  fireEvent.click(within(row()).getByRole("button", { name: "Mark as read" }));
  // The label flips before the action settles, and the button ignores clicks
  // until it does, so wait for it to accept the next one.
  await waitFor(() =>
    expect(
      within(row()).getByRole("button", { name: "Mark as unread" }),
    ).toHaveAttribute("aria-disabled", "false"),
  );
  expect(mock.markRead).toHaveBeenCalledWith({ id: "two" });
  expect(data.pages[0]!.notifications[0]!.readAt).toBeNull();
  expect(data.pages[1]!.notifications[0]!.readAt).toBeInstanceOf(Date);
  fireEvent.click(
    within(row()).getByRole("button", { name: "Mark as unread" }),
  );
  await waitFor(() =>
    within(row()).getByRole("button", { name: "Mark as read" }),
  );
  expect(mock.markUnread).toHaveBeenCalledWith({ id: "two" });
  expect(data.pages[1]!.notifications[0]!.readAt).toBeNull();
  expect(data.pages[1]?.nextCursor).toBe("oldest");
  expect(data.pageParams).toEqual([null, "older"]);
  expect(mock.listInvalidate).not.toHaveBeenCalled();
  expect(mock.countInvalidate).toHaveBeenCalledTimes(2);
});

it("updates successful group rows and reports the failed rows in a single toast", async () => {
  const metadata = { eventId: "event", eventSlug: "event" };
  data.pages[0]!.notifications = [
    notice("one", { metadata }),
    notice("two", { metadata }),
    notice("three", { metadata }),
  ];
  mock.markRead.mockRejectedValueOnce(new Error("Unavailable"));
  showInbox();
  const disclosure = screen.getByRole("button", {
    name: "3 updates about this event",
  });
  const controlled = document.getElementById(
    disclosure.getAttribute("aria-controls")!,
  );
  expect(controlled).not.toBeNull();
  expect(controlled).not.toBeVisible();
  const row = disclosure.closest("li")!;
  fireEvent.click(within(row).getByRole("button", { name: "Mark as read" }));
  await waitFor(() => expect(mock.error).toHaveBeenCalledTimes(1));
  expect(mock.error).toHaveBeenCalledWith("1 of 3 could not be updated.");
  expect(mock.markRead.mock.calls).toEqual([
    [{ id: "one" }],
    [{ id: "two" }],
    [{ id: "three" }],
  ]);
  expect(data.pages[0]!.notifications.map(({ readAt }) => !!readAt)).toEqual([
    false,
    true,
    true,
  ]);
  expect(mock.listInvalidate).not.toHaveBeenCalled();
  expect(mock.countInvalidate).toHaveBeenCalledTimes(1);
  fireEvent.click(disclosure);
  expect(disclosure).toHaveAttribute("aria-expanded", "true");
  expect(controlled).toBeVisible();
  expect(within(controlled!).getAllByRole("listitem")).toHaveLength(3);
});

it("leaves the row and cache intact when deletion fails", async () => {
  mock.remove.mockRejectedValueOnce(new Error("Unavailable"));
  showInbox(true);
  const row = screen.getByRole("link", { name: "Notice one" }).closest("li")!;
  await selectDelete(row);
  await waitFor(() => expect(mock.error).toHaveBeenCalledTimes(1));
  expect(row).toBeVisible();
  expect(mock.countInvalidate).not.toHaveBeenCalled();
  expect(mock.listInvalidate).not.toHaveBeenCalled();
});
