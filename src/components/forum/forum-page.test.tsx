import { fireEvent, render, screen, within } from "@testing-library/react";
import type { ComponentProps, ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  redesign: false,
  shell: null as "community" | null,
  member: false,
  search: "",
}));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.redesign,
}));
const { mockUseQuery, pin, lock } = vi.hoisted(() => ({
  mockUseQuery: vi.fn(),
  pin: vi.fn(),
  lock: vi.fn(),
}));

vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({}),
    forum: {
      getThreads: { useQuery: mockUseQuery },
      pinThread: { useMutation: () => ({ mutate: pin }) },
      lockThread: { useMutation: () => ({ mutate: lock }) },
    },
  },
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: {
    useSession: () => ({
      data: state.member ? { user: { id: "member" } } : null,
    }),
  },
}));
vi.mock("@/components/site-chrome-gate", () => ({
  useSiteShell: () => state.shell,
}));
vi.mock("@/components/auth/session-provider", () => ({
  useInitialAuthUser: () => null,
  usePageDocumentAuthUser: () => null,
}));
vi.mock("@/components/auth/auth-required-dialog", () => ({
  useRequireAuth: () => ({ promptAuth: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(state.search),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: ComponentProps<"a">) => (
    <a href={typeof href === "string" ? href : String(href)} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("next-intl", () => ({
  useTranslations: () =>
    Object.assign(
      (key: string, values?: { count?: number }) =>
        values?.count === undefined ? key : `${key} ${values.count}`,
      {
        rich: (
          key: string,
          values: { count: number; number: (value: number) => ReactNode },
        ) => {
          const labels =
            key === "threadViews" ? ["view", "views"] : ["reply", "replies"];
          return (
            <>
              {values.number(values.count)} {labels[values.count === 1 ? 0 : 1]}
            </>
          );
        },
      },
    ),
  useFormatter: () => ({
    relativeTime: () => "yesterday",
    number: (value: number, options: { unit: string }) =>
      `${value}${options.unit[0]}`,
  }),
  useNow: () => new Date("2026-11-28T00:00:00Z"),
}));

import { ForumPage } from "./forum-page";

function queryFailing(code: string) {
  mockUseQuery.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: true,
    error: { data: { code } },
    refetch: vi.fn(),
  });
}

describe("ForumPage", () => {
  beforeEach(() => {
    mockUseQuery.mockReset();
    state.shell = null;
    state.redesign = false;
    state.member = false;
    state.search = "";
  });

  it("shows a members-only note when the community forum is not readable", () => {
    queryFailing("NOT_FOUND");
    render(<ForumPage communitySlug="secret-guild" />);
    expect(screen.getByText("membersOnlyTitle")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /retry/i })).toBeNull();
  });

  it("keeps the retryable error for other failures", () => {
    queryFailing("INTERNAL_SERVER_ERROR");
    render(<ForumPage communitySlug="secret-guild" />);
    expect(screen.queryByText("membersOnlyTitle")).toBeNull();
  });

  it("uses Sans tabs and the shared primary button only in the redesigned frame", () => {
    state.member = true;
    state.shell = "community";
    state.redesign = true;
    mockUseQuery.mockReturnValue({ data: { threads: [] }, isLoading: false });
    const { rerender } = render(<ForumPage communitySlug="workbench" />);
    expect(
      screen
        .getByRole("heading", { level: 1 })
        .closest("[data-discussion-index]"),
    ).toHaveClass("max-w-community");
    const tab = screen.getByRole("button", { name: "all" });
    expect(tab).toHaveAttribute("aria-pressed", "true");
    expect(tab).not.toHaveClass("uppercase", "font-mono");
    expect(tab.parentElement).not.toHaveClass("border-b");
    expect(screen.getByRole("combobox", { name: "sort" })).toHaveAttribute(
      "data-slot",
      "select-trigger",
    );
    expect(screen.getByRole("link", { name: "newThread" })).toHaveAttribute(
      "data-variant",
      "default",
    );
    state.redesign = false;
    rerender(<ForumPage communitySlug="workbench" />);
    expect(
      screen
        .getByRole("heading", { level: 1 })
        .closest("[data-discussion-index]"),
    ).toHaveClass("max-w-4xl");
    state.shell = null;
    rerender(<ForumPage communitySlug="workbench" />);
    const legacyTab = screen.getByRole("button", { name: "all" });
    expect(legacyTab).toHaveClass("uppercase", "font-mono");
    expect(legacyTab.parentElement).toHaveClass("border-b");
    expect(screen.getByRole("combobox").tagName).toBe("SELECT");
    expect(screen.getByRole("link", { name: "newThread" })).not.toHaveAttribute(
      "data-variant",
    );
  });

  it("makes a legacy thread scannable and keeps the moderator control outside the link", () => {
    state.shell = "community";
    mockUseQuery.mockReturnValue({
      data: {
        totalDocs: 1,
        threads: [
          {
            id: 7,
            slug: "jig",
            title: "Build a jig",
            category: "showcase",
            authorName: "Ada Example",
            authorRole: "moderator",
            isPinned: true,
            isLocked: true,
            replyCount: 2,
            viewCount: 4,
            lastActivityAt: "2026-11-27T00:00:00Z",
            lastReply: {
              authorName: "Recent Member",
              createdAt: "2026-11-27T00:00:00Z",
            },
            createdAt: "2026-11-26T00:00:00Z",
          },
        ],
      },
      isLoading: false,
    });
    const { rerender } = render(
      <ForumPage communitySlug="workbench" memberRole="owner" />,
    );
    const row = screen.getByRole("link", { name: /Build a jig/ });
    expect(row).toHaveAttribute("href", "/communities/workbench/forum/jig");
    expect(within(row).getByText("Ada Example")).toBeVisible();
    expect(within(row).getByText("2")).toHaveClass("font-mono");
    expect(row).toHaveTextContent(/2\s*replies/);
    expect(within(row).queryByText("pinned")).toBeNull();
    expect(within(row).getByText("locked")).toBeVisible();
    expect(within(row).getByText("1d").closest("time")).toHaveAttribute(
      "datetime",
      "2026-11-27T00:00:00.000Z",
    );
    const menu = screen.getByRole("button", { name: "moderateThread" });
    expect(row).not.toContainElement(menu);
    fireEvent.keyDown(menu, { key: "Enter" });
    fireEvent.click(screen.getByRole("menuitem", { name: "unpinThread" }));
    expect(pin).toHaveBeenCalledWith({ threadId: 7, isPinned: false });
    rerender(<ForumPage communitySlug="workbench" memberRole="member" />);
    expect(screen.queryByRole("button", { name: "moderateThread" })).toBeNull();
  });

  it("groups pins above regular threads and places the result count in the list header", () => {
    state.shell = "community";
    const row = {
      category: "general",
      authorName: "Ada Example",
      createdAt: "2026-11-27T00:00:00Z",
    };
    mockUseQuery.mockReturnValue({
      data: {
        totalDocs: 3,
        threads: [
          {
            ...row,
            id: 1,
            slug: "guide",
            title: "The workshop guide",
            isPinned: true,
          },
          {
            ...row,
            id: 2,
            slug: "drawer",
            title: "Fix a drawer",
            viewCount: 6,
          },
          { ...row, id: 3, slug: "bag", title: "Mend a bag", viewCount: 0 },
        ],
      },
      isLoading: false,
    });

    render(<ForumPage communitySlug="workbench" />);
    const [pinned, ordinary] = screen.getAllByRole("list");
    expect(pinned).toHaveAccessibleName("pinnedGroup");
    expect(
      within(pinned!).getByRole("link", { name: /The workshop guide/ }),
    ).toHaveTextContent(/0\s*replies/);
    expect(within(pinned!).queryByText("pinned", { exact: true })).toBeNull();
    const count = screen.getByText("threadCount 3");
    expect(
      screen.getByRole("heading", { name: "title" }).closest("header"),
    ).toContainElement(count);
    expect(
      screen.getByRole("region", { name: "threads" }),
    ).not.toContainElement(count);
    expect(ordinary).toHaveAccessibleName("threads");
    expect(
      within(ordinary!)
        .getAllByRole("link")
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      "/communities/workbench/forum/drawer",
      "/communities/workbench/forum/bag",
    ]);
    expect(
      within(ordinary!).getByRole("link", { name: /Fix a drawer/ }),
    ).toHaveTextContent(/6\s*views/);
    expect(
      within(ordinary!).getByRole("link", { name: /Mend a bag/ }),
    ).not.toHaveTextContent(/\bviews?\b/);
  });

  it("does not retry a NOT_FOUND answer but retries other errors", () => {
    queryFailing("NOT_FOUND");
    render(<ForumPage communitySlug="secret-guild" />);
    const retry = mockUseQuery.mock.calls[0]![1].retry as (
      n: number,
      err: { data?: { code?: string } },
    ) => boolean;
    expect(retry(0, { data: { code: "NOT_FOUND" } })).toBe(false);
    expect(retry(0, { data: { code: "INTERNAL_SERVER_ERROR" } })).toBe(true);
    expect(retry(3, { data: { code: "INTERNAL_SERVER_ERROR" } })).toBe(false);
  });
});

it("applies the palette query to the redesigned forum's existing search", () => {
  state.shell = "community";
  state.search = "q=bench+repair";
  render(<ForumPage communitySlug="makers" />);
  expect(screen.getByRole("searchbox")).toHaveValue("bench repair");
  expect(mockUseQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({
      search: "bench repair",
      page: 1,
      communitySlug: "makers",
    }),
    expect.anything(),
  );
});

it("uses the legacy forum's defaults with the redesign off", () => {
  state.shell = null;
  state.search = "q=bench+repair";
  render(<ForumPage />);
  expect(screen.getByRole("textbox")).toHaveValue("");
  expect(mockUseQuery).toHaveBeenLastCalledWith(
    expect.objectContaining({ search: undefined, page: 1 }),
    expect.anything(),
  );
});
