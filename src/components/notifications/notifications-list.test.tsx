import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../../messages/en.json";
import nl from "../../../messages/nl.json";
import { ConfirmProvider } from "@/components/confirm-dialog";

type Row = {
  id: string;
  title: string;
  content: string;
  readAt: Date | null;
  createdAt: Date;
  metadata: unknown;
  type: string;
};

type ListQuery = {
  data:
    | { pages: { notifications: Row[]; nextCursor: string | null }[] }
    | undefined;
  isPending: boolean;
  isError: boolean;
  refetch: () => void;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  isFetching?: boolean;
  isFetchNextPageError?: boolean;
  fetchNextPage: () => void;
};

const state = vi.hoisted(() => ({
  list: undefined as unknown as ListQuery,
  queryInput: vi.fn(),
  roster: vi.fn(),
  reels: vi.fn(),
  project: vi.fn(),
  mutate: {
    markRead: vi.fn(),
    markUnread: vi.fn(),
    delete: vi.fn(),
    deleteAll: vi.fn(),
    deleteAllRead: vi.fn(),
  },
}));

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

vi.mock("@/trpc/react", () => {
  const mutation = (name: keyof typeof state.mutate) => ({
    useMutation: () => ({
      mutate: state.mutate[name],
      mutateAsync: async (input: unknown) => {
        state.mutate[name](input);
      },
      isPending: false,
    }),
  });
  return {
    api: {
      useUtils: () => ({
        notifications: {
          list: {
            invalidate: vi.fn(),
            cancel: vi.fn(),
            setInfiniteData: vi.fn(),
          },
          unreadCount: { invalidate: vi.fn() },
        },
      }),
      communities: {
        getMembers: { useQuery: state.roster },
        getMyCommunities: { useQuery: () => ({ data: [] }) },
      },
      feed: { getReels: { useQuery: state.reels } },
      launchpad: { getBySlug: { useQuery: state.project } },
      notifications: {
        unreadCount: { useQuery: () => ({ data: { count: 1 } }) },
        list: {
          useInfiniteQuery: (input: unknown) => {
            state.queryInput(input);
            return state.list;
          },
        },
        markRead: mutation("markRead"),
        markUnread: mutation("markUnread"),
        delete: mutation("delete"),
        deleteAll: mutation("deleteAll"),
        deleteAllRead: mutation("deleteAllRead"),
      },
    },
  };
});

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

import { NotificationInbox } from "./notification-inbox";
import { NotificationsList } from "./notifications-list";

const NOW = new Date("2026-10-02T10:00:00.000Z");

const UNREAD: Row = {
  id: "n1",
  type: "broadcast",
  title: "Ada replied to your thread",
  content: "Nice idea!",
  readAt: null,
  createdAt: new Date("2026-10-02T08:00:00.000Z"),
  metadata: { reviewPath: "/communities/makers/settings/agent" },
};

const READ: Row = {
  id: "n2",
  type: "broadcast",
  title: "Welcome to Makers",
  content: "Say hi.",
  readAt: new Date("2026-10-01T10:00:00.000Z"),
  createdAt: new Date("2026-09-30T10:00:00.000Z"),
  metadata: null,
};

function loaded(rows: Row[]): ListQuery {
  return {
    data: { pages: [{ notifications: rows, nextCursor: null }] },
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    fetchNextPage: vi.fn(),
  };
}

function renderList(locale: "en" | "nl" = "en", redesigned = false) {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={locale === "en" ? en : nl}
      now={NOW}
      timeZone="Europe/Amsterdam"
    >
      <ConfirmProvider>
        <NotificationsList redesigned={redesigned} />
      </ConfirmProvider>
    </NextIntlClientProvider>,
  );
}

function rowFor(title: string): HTMLElement {
  return screen.getByText(title).closest<HTMLElement>("li")!;
}

describe("NotificationsList", () => {
  beforeEach(() => {
    for (const fn of Object.values(state.mutate)) fn.mockReset();
  });

  it("shows a skeleton while loading", () => {
    state.list = { ...loaded([]), data: undefined, isPending: true };
    const { container } = renderList();

    expect(
      screen.getByRole("heading", { level: 2, name: /notifications/i }),
    ).toBeTruthy();
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
  });

  it("shows an error with retry, not 'no notifications', when the load fails", () => {
    const refetch = vi.fn();
    state.list = {
      ...loaded([]),
      data: undefined,
      isError: true,
      refetch,
    };
    renderList();

    expect(screen.getByRole("alert")).toBeTruthy();
    expect(screen.queryByText("No notifications yet")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it("teaches what shows up here when there is nothing", () => {
    state.list = loaded([]);
    renderList();

    expect(screen.getByText("No notifications yet")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Explore communities" }),
    ).toHaveAttribute("href", "/communities");
  });

  it("marks unread with words, not colour alone, and dates relatively", () => {
    state.list = loaded([UNREAD, READ]);
    renderList();

    expect(within(rowFor(UNREAD.title)).getByText("New")).toBeTruthy();
    expect(within(rowFor(READ.title)).queryByText("New")).toBeNull();
    expect(within(rowFor(UNREAD.title)).getByText("2 hours ago")).toBeTruthy();
    const time = rowFor(READ.title).querySelector("time")!;
    expect(time.getAttribute("dateTime")).toBe(READ.createdAt.toISOString());
  });

  it("keeps row actions reachable by keyboard and on touch", () => {
    state.list = loaded([UNREAD, READ]);
    renderList();

    const unreadRow = rowFor(UNREAD.title);
    const markRead = within(unreadRow).getByRole("button", {
      name: "Mark as read",
    });
    markRead.focus();
    expect(document.activeElement).toBe(markRead);
    // Hidden only until hover or focus; always shown without hover (touch).
    const actions = unreadRow.querySelector(
      '[data-slot="notification-actions"]',
    )!;
    expect(actions.className).toContain("group-focus-within:opacity-100");
    expect(actions.className).toContain("[@media(hover:none)]:opacity-100");

    fireEvent.click(markRead);
    expect(state.mutate.markRead).toHaveBeenCalledWith({ id: "n1" });

    fireEvent.click(
      within(rowFor(READ.title)).getByRole("button", {
        name: "Mark as unread",
      }),
    );
    expect(state.mutate.markUnread).toHaveBeenCalledWith({ id: "n2" });
    fireEvent.click(
      within(rowFor(READ.title)).getByRole("button", { name: "Delete" }),
    );
    expect(state.mutate.delete).toHaveBeenCalledWith({ id: "n2" });
  });

  it("asks before clearing all, and clears only after confirming", async () => {
    state.list = loaded([UNREAD, READ]);
    renderList();

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(within(dialog).getByText("Clear all notifications?")).toBeTruthy();
    expect(state.mutate.deleteAll).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Clear" }));
    });
    await waitFor(() =>
      expect(state.mutate.deleteAll).toHaveBeenCalledTimes(1),
    );
  });

  it("keeps everything when clearing all is cancelled", async () => {
    state.list = loaded([UNREAD, READ]);
    renderList();

    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    const dialog = await screen.findByRole("alertdialog");
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    });
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(state.mutate.deleteAll).not.toHaveBeenCalled();
  });

  it("asks before clearing read notifications too", async () => {
    state.list = loaded([UNREAD, READ]);
    renderList();

    fireEvent.click(screen.getByRole("button", { name: "Clear read" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(state.mutate.deleteAllRead).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Clear" }));
    });
    await waitFor(() =>
      expect(state.mutate.deleteAllRead).toHaveBeenCalledTimes(1),
    );
  });

  it("marks a notification read when its review link is followed", () => {
    state.list = loaded([UNREAD]);
    renderList();

    const link = screen.getByRole("link", { name: "Review suggestion" });
    expect(link).toHaveAttribute("href", "/communities/makers/settings/agent");
    fireEvent.click(link);
    expect(state.mutate.markRead).toHaveBeenCalledWith({ id: "n1" });
  });

  it("renders in Dutch", () => {
    state.list = loaded([UNREAD]);
    renderList("nl");

    expect(
      screen.getByRole("button", { name: "Alles als gelezen markeren" }),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Alles wissen" })).toBeTruthy();
    expect(screen.getByText("Nieuw")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Markeren als gelezen" }),
    ).toBeTruthy();
    expect(screen.getByText("2 uur geleden")).toBeTruthy();
  });
});

describe("redesigned notifications", () => {
  beforeEach(() => {
    for (const fn of Object.values(state.mutate)) fn.mockReset();
  });

  it("keeps the read toggle in place and makes the moderation destination actionable", async () => {
    const path = "/communities/makers/reels?v=123";
    state.list = loaded([
      {
        ...UNREAD,
        type: "post_reported",
        metadata: { path },
        content: `Please [review it](${path}).`,
      },
      READ,
    ]);
    renderList("en", true);
    const unread = rowFor(UNREAD.title);
    expect(within(unread).getByText("New")).toBeInTheDocument();
    expect(within(rowFor(READ.title)).queryByText("New")).toBeNull();
    expect(screen.getByText("1 unread notification")).toBeVisible();
    const toggle = within(unread).getByRole("button", { name: "Mark as read" });
    toggle.focus();
    fireEvent.click(toggle);
    expect(toggle).toHaveFocus();
    expect(state.mutate.markRead).toHaveBeenCalledWith({ id: UNREAD.id });
    const link = within(unread).getByRole("link", { name: "Review post" });
    expect(link).toHaveAttribute("href", path);
    expect(within(unread).getAllByRole("link")).toHaveLength(1);
    expect(
      screen.getByRole("link", { name: "Email preferences" }),
    ).toHaveAttribute("href", "/dashboard/settings#notifications");
  });

  it("preserves the original text moderation path", () => {
    const path = "/communities/makers";
    state.list = loaded([
      {
        ...UNREAD,
        type: "post_reported",
        metadata: { path, postId: 123 },
        content: `Please [review it](${path}).`,
      },
    ]);
    renderList("en", true);
    const row = rowFor(UNREAD.title);
    expect(within(row).getAllByRole("link")).toHaveLength(1);
    expect(
      within(row).getByRole("link", { name: "Review post" }),
    ).toHaveAttribute("href", path);
  });

  it("keeps mark all visible and confirms destructive bulk actions", async () => {
    state.list = loaded([UNREAD, READ]);
    renderList("en", true);
    fireEvent.click(screen.getByRole("button", { name: "Mark all read" }));
    expect(state.mutate.markRead).toHaveBeenCalledWith({});
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Mark all read" }),
      ).toHaveAttribute("aria-disabled", "false"),
    );
    fireEvent.keyDown(screen.getByRole("button", { name: "Inbox actions" }), {
      key: "Enter",
    });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Clear all" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(state.mutate.deleteAll).not.toHaveBeenCalled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Clear" }));
    await waitFor(() =>
      expect(state.mutate.deleteAll).toHaveBeenCalledTimes(1),
    );
  });
});

it("filters the loaded notification pages with the same list input", () => {
  const mention = { ...READ, type: "post_mention" };
  state.list = loaded([UNREAD, mention]);
  renderList("en", true);
  fireEvent.click(screen.getByRole("button", { name: "Unread" }));
  expect(screen.getByText(UNREAD.title)).toBeVisible();
  expect(screen.queryByText(mention.title)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Mentions" }));
  expect(screen.getByText(mention.title)).toBeVisible();
  expect(screen.queryByText(UNREAD.title)).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /^All$/ }));
  expect(screen.getByText(UNREAD.title)).toBeVisible();
  expect(
    state.queryInput.mock.calls.every(
      ([input]) => !("view" in input) && !("focusId" in input),
    ),
  ).toBe(true);
});

function inboxContent(
  props: React.ComponentProps<typeof NotificationInbox> = {},
) {
  return (
    <NextIntlClientProvider
      locale="en"
      messages={en}
      now={NOW}
      timeZone="Europe/Amsterdam"
    >
      <ConfirmProvider>
        <NotificationInbox {...props} />
      </ConfirmProvider>
    </NextIntlClientProvider>
  );
}

function renderInbox(
  props: React.ComponentProps<typeof NotificationInbox> = {},
) {
  return render(inboxContent(props));
}

function pagedNotices(pages: number, start: Row[], base: ListQuery): ListQuery {
  return {
    ...base,
    hasNextPage: true,
    data: {
      pages: Array.from({ length: pages }, (_, i) => ({
        notifications: i === 0 ? start : [],
        nextCursor: String(i + 1),
      })),
    },
  };
}

function renderInboxWithPages(
  pages: number,
  start: Row[],
  base: ListQuery,
  noticeId?: string,
) {
  state.list = pagedNotices(pages, start, base);
  return renderInbox({ noticeId });
}

it("finds a focused notification across existing cursor pages", async () => {
  const first = loaded([UNREAD]);
  state.list = { ...first, hasNextPage: true };
  const { rerender } = renderInbox({ noticeId: READ.id });
  expect(first.fetchNextPage).toHaveBeenCalledWith({ cancelRefetch: false });
  expect(screen.queryByText("This notification is unavailable")).toBeNull();
  state.list = {
    ...first,
    data: {
      pages: [
        { notifications: [UNREAD], nextCursor: "older" },
        { notifications: [READ], nextCursor: null },
      ],
    },
  };
  rerender(
    <NextIntlClientProvider
      locale="en"
      messages={en}
      now={NOW}
      timeZone="Europe/Amsterdam"
    >
      <ConfirmProvider>
        <NotificationInbox noticeId={READ.id} />
      </ConfirmProvider>
    </NextIntlClientProvider>,
  );
  expect(screen.getByText(READ.title)).toBeVisible();
  expect(screen.queryByText(UNREAD.title)).toBeNull();
  expect(screen.getByRole("link", { name: "Back to inbox" })).toHaveAttribute(
    "href",
    "/dashboard/notifications",
  );
  expect(state.queryInput).toHaveBeenLastCalledWith({ limit: 30 });
});

it("keeps grouped notices expandable and deletes the whole group after one confirmation", async () => {
  state.mutate.delete.mockClear();
  state.list = loaded([
    {
      ...UNREAD,
      title: "You’re now an organizer",
      type: "hackathon_staff_grant",
      content: 'You were added as an organizer for "Open bench".',
      metadata: { role: "organizer", challengeId: "42" },
    },
    {
      ...READ,
      title: "You’re now a judge",
      type: "hackathon_staff_grant",
      metadata: { role: "judge", challengeId: "42" },
    },
  ]);
  renderInbox({ onClose: vi.fn() });
  const disclosure = screen.getByRole("button", {
    name: "You’re now an organizer · 1 more update",
  });
  expect(screen.getByText("Open bench").parentElement).toHaveTextContent(
    "2 updates",
  );
  fireEvent.click(disclosure);
  expect(disclosure).toHaveAttribute("aria-expanded", "true");
  expect(screen.getAllByText("You’re now an organizer")).toHaveLength(2);
  expect(screen.getByText("You’re now a judge")).toBeVisible();
  const group = disclosure.closest("li")!;
  fireEvent.keyDown(
    within(group).getByRole("button", { name: "Notification actions" }),
    {
      key: "Enter",
    },
  );
  fireEvent.click(await screen.findByRole("menuitem", { name: "Delete" }));
  const dialog = await screen.findByRole("alertdialog");
  expect(state.mutate.delete).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
  await waitFor(() =>
    expect(state.mutate.delete.mock.calls).toEqual([
      [{ id: UNREAD.id }],
      [{ id: READ.id }],
    ]),
  );
});

it("shows the stored action, long preview and type icon in the compact bell", () => {
  const content =
    "A long notification preview stays visible after the message grows beyond a short sentence. "
      .repeat(5)
      .trim();
  const link = "/communities/makers/settings/agent";
  state.list = loaded([
    {
      ...UNREAD,
      content,
      metadata: { reviewPath: link, linkLabel: "Review suggestion" },
    },
    {
      ...READ,
      type: "event_reminder",
      content: "Details for [Open bench](/events/bench)",
    },
  ]);
  renderInbox({ onClose: vi.fn() });
  const row = rowFor(UNREAD.title);
  expect(row.querySelector("[data-notice-icon] svg")).toBeVisible();
  expect(within(row).getByText(content)).toHaveClass("line-clamp-2");
  const action = within(row).getByRole("link", { name: UNREAD.title });
  expect(action).toBeVisible();
  expect(action).toHaveAccessibleDescription("Review suggestion");
  expect(action).toHaveAttribute("href", link);
  fireEvent.click(action);
  expect(state.mutate.markRead).toHaveBeenCalledWith({ id: UNREAD.id });
  expect(state.roster).not.toHaveBeenCalled();
  expect(state.reels).not.toHaveBeenCalled();
  expect(state.project).not.toHaveBeenCalled();
});

it("keeps stored markdown destinations on the focused notice", () => {
  state.list = loaded([
    {
      ...READ,
      type: "event_reminder",
      content: "Read the [event details](/events/bench).",
    },
  ]);
  renderInbox({ noticeId: READ.id });
  expect(screen.getByRole("link", { name: "event details" })).toHaveAttribute(
    "href",
    "/events/bench",
  );
  expect(screen.queryByRole("link", { name: "Open notification" })).toBeNull();
});

it.each(["Unread", "Mentions"])(
  "caps the automatic %s scan and resumes only on request",
  (view) => {
    const base = loaded([]);
    const { rerender } = renderInboxWithPages(1, [READ], base);
    fireEvent.click(screen.getByRole("button", { name: view }));
    for (let page = 2; page <= 5; page++) {
      state.list = pagedNotices(page, [READ], base);
      rerender(inboxContent());
    }
    expect(base.fetchNextPage).toHaveBeenCalledTimes(4);
    expect(
      screen.getByText("No matches in the notifications checked"),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Keep looking" }));
    expect(base.fetchNextPage).toHaveBeenCalledTimes(5);
  },
);

it("stops a focused notice scan at five pages and hides all-notice actions", async () => {
  const base = loaded([]);
  renderInboxWithPages(5, [READ], base, UNREAD.id);
  expect(base.fetchNextPage).not.toHaveBeenCalled();
  expect(screen.getByText("This notification is unavailable")).toBeVisible();
  expect(screen.queryByRole("button", { name: "Mark all read" })).toBeNull();
  expect(screen.getByRole("link", { name: "Back to inbox" })).toBeVisible();
  fireEvent.keyDown(screen.getByRole("button", { name: "Inbox actions" }), {
    key: "Enter",
  });
  expect(
    await screen.findByRole("menuitem", { name: "Clear read" }),
  ).toBeVisible();
  expect(screen.queryByRole("menuitem", { name: "Clear all" })).toBeNull();
});

it.each([
  [
    "event_conflict",
    { reviewPath: "/events/bench" },
    "Open event",
    "/events/bench",
  ],
  [
    "hackathon_staff_grant",
    { eventSlug: "bench" },
    "Open the challenge",
    "/events/bench",
  ],
  [
    "launchpad_comment",
    { projectSlug: "bench" },
    "Open project",
    "/launchpad/bench",
  ],
  [
    "hackathon_staff_grant",
    { challengeId: "42" },
    "Open notification",
    "/dashboard/notifications?notice=n1",
  ],
] as const)(
  "names the existing destination for %s",
  (type, metadata, label, href) => {
    state.list = loaded([{ ...UNREAD, type, metadata }]);
    renderInbox();
    const action = screen.getByRole("link", { name: label });
    expect(action).toHaveAttribute("href", href);
    fireEvent.click(action);
    expect(state.mutate.markRead).toHaveBeenCalledWith({ id: UNREAD.id });
  },
);
