import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";
import { plainTextToLexical } from "@/server/challenge-engine/lexical";
import { forumBodyToLexical } from "@/server/communities/forum-body";
import { createMemoryStorage } from "@/test/memory-storage";
import type { ForumReply, ForumThread } from "@/payload-types";

const m = vi.hoisted(() => ({
  mutate: vi.fn(),
  editThread: vi.fn(),
  unlock: vi.fn(),
  promptAuth: vi.fn(),
  openRulesModal: vi.fn(),
  error: undefined as { message: string; data?: { code: string } } | undefined,
  pending: false,
  rulesAccepted: false,
  thread: undefined as ForumThread | undefined,
}));

vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({}),
    communities: { getMyCommunities: { useQuery: () => ({}) } },
    forum: {
      getRules: {
        useQuery: () => ({
          isSuccess: true,
          data: { hasAccepted: m.rulesAccepted },
        }),
      },
      getThread: { useQuery: () => ({ data: m.thread }) },
      getReplies: { useQuery: () => ({}) },
      incrementViewCount: { useMutation: () => ({ mutate: vi.fn() }) },
      editThread: { useMutation: () => ({ mutate: m.editThread }) },
      deleteThread: { useMutation: () => ({}) },
      editReply: { useMutation: () => ({}) },
      deleteReply: { useMutation: () => ({}) },
      pinThread: { useMutation: () => ({}) },
      lockThread: { useMutation: () => ({ mutate: m.unlock }) },
      addReply: {
        useMutation: () => ({
          mutate: m.mutate,
          isPending: m.pending,
          isError: !!m.error,
          error: m.error,
        }),
      },
    },
  },
}));
vi.mock("@/components/site-chrome-gate", () => ({ useSiteShell: () => "hub" }));
vi.mock("@/components/auth/session-provider", () => ({
  useInitialAuthUser: () => ({ id: "a1" }),
  usePageDocumentAuthUser: () => null,
}));
vi.mock("@/server/better-auth/client", () => ({
  authClient: { useSession: () => ({ data: null }) },
}));
vi.mock("@/components/auth/auth-required-dialog", () => ({
  useRequireAuth: () => ({ promptAuth: m.promptAuth }),
}));
vi.mock("@/components/confirm-dialog", () => ({ useConfirm: () => vi.fn() }));
vi.mock("@/components/community/rules-provider", () => ({
  useRulesModal: () => ({ openRulesModal: m.openRulesModal }),
}));

import { ThreadConversation } from "./thread-conversation";
import { ThreadRow } from "./thread-row";
import { ReplyList } from "./reply-list";
import { ThreadActions } from "./thread-actions";
import { ThreadDetail } from "./thread-detail";

const thread: ForumThread = {
  id: 7,
  slug: "build-a-jig",
  title: "Build a jig",
  content: plainTextToLexical("Try a straight guide first."),
  category: "showcase",
  authorId: "a1",
  authorName: "Ada Example",
  replyCount: 1,
  createdAt: "2026-11-24T00:00:00Z",
  updatedAt: "2026-11-24T10:30:00Z",
};

function conversation(
  props: Partial<React.ComponentProps<typeof ThreadConversation>> = {},
) {
  return (
    <NextIntlClientProvider
      locale="en"
      messages={en}
      timeZone="UTC"
      now={new Date("2026-11-28")}
    >
      <ThreadConversation
        thread={thread}
        communitySlug="workbench-notes"
        user={{ id: "a1", name: "Ada Example" }}
        replies={<p>I’ve tried this with hardwood.</p>}
        {...props}
      />
    </NextIntlClientProvider>
  );
}

describe("ThreadConversation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("localStorage", createMemoryStorage());
    m.error = undefined;
    m.pending = false;
    m.rulesAccepted = false;
    m.thread = undefined;
  });

  afterEach(() => vi.unstubAllGlobals());

  it("opens the collapsed composer on focus and keeps it as the only reply entry", () => {
    render(conversation());
    const original = screen.getByRole("article", { name: "Build a jig" });
    expect(
      within(original).getByText("Try a straight guide first."),
    ).toBeVisible();
    const replyText = screen.getByText("I’ve tried this with hardwood.");
    expect(original).not.toContainElement(replyText);
    const composer = screen.getByRole("textbox", { name: "Write a reply" });
    expect(screen.queryByRole("link", { name: "Reply" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reply" })).toBeNull();
    expect(composer).toBeVisible();
    expect(within(original).getByRole("textbox")).toBe(composer);
    expect(
      composer.compareDocumentPosition(replyText) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(composer).toHaveAttribute("rows", "1");
    expect(screen.queryByRole("group", { name: "Text formatting" })).toBeNull();

    act(() => composer.focus());
    expect(composer).toHaveFocus();
    expect(composer).toHaveAttribute("rows", "2");
    expect(
      screen.getByRole("group", { name: "Text formatting" }),
    ).toBeVisible();

    act(() => composer.blur());
    expect(composer).toHaveAttribute("rows", "1");
    expect(screen.queryByRole("group", { name: "Text formatting" })).toBeNull();
  });

  it("shows the stored view count in the row and thread alongside reply activity", () => {
    const withReply = {
      ...thread,
      viewCount: 12,
      lastReply: {
        createdAt: "2026-11-26T00:00:00Z",
        authorName: "Alex Smith",
      },
    };
    render(
      <NextIntlClientProvider
        locale="en"
        messages={en}
        timeZone="UTC"
        now={new Date("2026-11-28")}
      >
        <ul>
          <ThreadRow thread={withReply} canModerate={false} />
        </ul>
        <ThreadConversation thread={withReply} replies={null} />
      </NextIntlClientProvider>,
    );
    const activity = "Last reply 2 days ago · Alex Smith";
    const row = screen.getByRole("listitem");
    const timestamp = within(row).getByText("2d");
    expect(timestamp).toHaveClass("font-mono");
    expect(timestamp.closest("time")).toHaveAttribute("title", "2 days ago");
    const count = within(row).getByText("1", { exact: true });
    expect(count).toHaveClass("font-mono");
    expect(count.parentElement).not.toHaveClass("font-mono");
    expect(row).toHaveTextContent(/1\s*reply/);
    expect(row).not.toHaveTextContent("Alex Smith");
    expect(row).toHaveTextContent(/1\s*reply\s*12\s*views/);
    expect(within(row).getByText("12")).toHaveClass("font-mono");
    const original = screen.getByRole("article", { name: "Build a jig" });
    expect(original.querySelector("header")).toHaveTextContent(/12\s*views/);
    expect(screen.getByRole("region", { name: "1 reply" })).toHaveTextContent(
      activity,
    );
  });

  it("shows when an unreplied thread started and places the actions beside the title", () => {
    render(
      conversation({
        thread: { ...thread, replyCount: 0, viewCount: 0, lastReply: null },
        actions: <button type="button">Moderate</button>,
      }),
    );
    const title = screen.getByRole("heading", { name: "Build a jig" });
    expect(title.parentElement).toContainElement(
      screen.getByRole("button", { name: "Moderate" }),
    );
    expect(title.closest("header")).not.toHaveTextContent(/\bviews?\b/);
    expect(screen.getByRole("region", { name: "0 replies" })).toHaveTextContent(
      "Started 4 days ago",
    );
  });

  it.each([
    ["Connection lost", "Connection lost"],
    ["", en.forum.replyFailed],
  ])(
    "holds text on a failed reply and retries the same draft (%s)",
    (message, reason) => {
      const { rerender } = render(conversation());
      const input = screen.getByRole("textbox", { name: "Write a reply" });
      const composer = screen.getByRole("form", { name: "Write a reply" });
      fireEvent.change(input, { target: { value: "Try it on scrap wood." } });
      fireEvent.submit(composer);
      expect(m.mutate).toHaveBeenCalledWith({
        threadId: 7,
        content: "Try it on scrap wood.",
      });

      m.pending = true;
      rerender(conversation());
      expect(input).toHaveAttribute("readonly");
      fireEvent.submit(composer);
      expect(m.mutate).toHaveBeenCalledTimes(1);

      m.pending = false;
      m.error = new Error(message);
      rerender(conversation());
      expect(input).toHaveValue("Try it on scrap wood.");
      expect(screen.getByRole("alert")).toHaveTextContent(reason);
      fireEvent.click(screen.getByRole("button", { name: "Retry reply" }));
      expect(m.mutate).toHaveBeenCalledTimes(2);
      expect(m.mutate).toHaveBeenLastCalledWith({
        threadId: 7,
        content: "Try it on scrap wood.",
      });
    },
  );

  it("offers the existing rules dialog for the thread’s community without discarding the draft", () => {
    m.error = new Error("RULES_NOT_ACCEPTED");
    const { rerender } = render(conversation());
    const input = screen.getByRole("textbox", { name: "Write a reply" });
    fireEvent.change(input, { target: { value: "Still editing." } });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Please review and accept the community rules",
    );
    expect(screen.queryByRole("button", { name: "Retry reply" })).toBeNull();
    fireEvent.submit(screen.getByRole("form", { name: "Write a reply" }));
    expect(m.mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Community rules" }));
    expect(m.openRulesModal).toHaveBeenCalledWith("workbench-notes");
    expect(input).toHaveValue("Still editing.");

    m.rulesAccepted = true;
    rerender(conversation());
    expect(screen.queryByRole("alert")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Reply" }));
    expect(m.mutate).toHaveBeenCalledWith({
      threadId: 7,
      content: "Still editing.",
    });
  });

  it.each([
    ["This thread is locked", "This discussion is closed to new replies"],
    [
      "Must be an active community member",
      "Check your community membership before replying",
    ],
  ])(
    "keeps the draft when the server refuses to reply: %s",
    (message, reason) => {
      const { rerender, unmount } = render(conversation());
      const input = screen.getByRole("textbox", { name: "Write a reply" });
      fireEvent.change(input, { target: { value: "Still editing." } });
      fireEvent.click(screen.getByRole("button", { name: "Reply" }));

      m.error = new Error(message);
      rerender(conversation());
      expect(screen.getByRole("alert")).toHaveTextContent(reason);
      expect(screen.queryByRole("button", { name: "Retry reply" })).toBeNull();
      fireEvent.submit(screen.getByRole("form", { name: "Write a reply" }));
      expect(m.mutate).toHaveBeenCalledTimes(1);
      expect(input).toHaveValue("Still editing.");

      unmount();
      render(conversation());
      expect(
        screen.getByRole("textbox", { name: "Write a reply" }),
      ).toHaveValue("Still editing.");
    },
  );

  it("offers sign-in after an expired session and preserves the draft", () => {
    const { rerender } = render(conversation());
    const input = screen.getByRole("textbox", { name: "Write a reply" });
    fireEvent.change(input, { target: { value: "Still editing." } });
    m.error = { message: "UNAUTHORIZED", data: { code: "UNAUTHORIZED" } };
    rerender(conversation());

    expect(screen.getByRole("alert")).toHaveTextContent("Your session expired");
    expect(screen.queryByRole("button", { name: "Retry reply" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sign in to reply" }));
    expect(m.promptAuth).toHaveBeenCalledWith("Sign in to reply");
    expect(input).toHaveValue("Still editing.");
  });

  it("restores the draft after leaving the thread and keeps it scoped to its author", () => {
    const { unmount } = render(conversation());
    fireEvent.change(screen.getByRole("textbox", { name: "Write a reply" }), {
      target: { value: "A note I want to finish later." },
    });
    unmount();
    const reopened = render(conversation());
    expect(screen.getByRole("textbox", { name: "Write a reply" })).toHaveValue(
      "A note I want to finish later.",
    );
    expect(
      screen.getByRole("group", { name: "Text formatting" }),
    ).toBeVisible();
    reopened.rerender(conversation({ user: { id: "member-2" } }));
    expect(screen.getByRole("textbox", { name: "Write a reply" })).toHaveValue(
      "",
    );
  });

  it("tags only replies from the original poster by author ID", () => {
    const reply: ForumReply = {
      id: 1,
      thread: thread.id,
      authorId: thread.authorId,
      authorName: "Ada Example",
      content: plainTextToLexical("Here is what worked."),
      createdAt: "2026-11-25T00:00:00Z",
      updatedAt: "2026-11-25T00:00:00Z",
    };
    render(
      conversation({
        replies: (
          <ReplyList
            replies={[reply, { ...reply, id: 2, authorId: "other-member" }]}
            threadSlug={thread.slug}
            threadAuthorId={thread.authorId}
            redesigned
          />
        ),
      }),
    );

    const [fromAuthor, fromOtherMember] = screen.getAllByRole("listitem");
    expect(
      within(fromAuthor!).getByText("Author", { exact: true }),
    ).toBeVisible();
    expect(
      within(fromOtherMember!).queryByText("Author", { exact: true }),
    ).toBeNull();
  });

  it("keeps replies readable for guests and explains closed threads", () => {
    const { rerender } = render(conversation({ user: null }));
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Sign in to reply" }));
    expect(m.promptAuth).toHaveBeenCalledWith("Sign in to reply");
    const locked = { ...thread, isLocked: true };
    rerender(
      conversation({
        thread: locked,
        actions: <ThreadActions thread={locked} canModerate />,
      }),
    );
    expect(screen.getByText("Locked", { exact: true })).toBeVisible();
    const notice = screen.getByText("This discussion is closed to new replies");
    expect(notice).toBeVisible();
    expect(notice).toHaveClass("text-foreground", "bg-muted");
    expect(notice.querySelector("svg[aria-hidden='true']")).not.toBeNull();
    expect(screen.queryByRole("link", { name: "Reply" })).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.getByText("I’ve tried this with hardwood.")).toBeVisible();

    fireEvent.keyDown(
      screen.getByRole("button", { name: "Moderate Build a jig" }),
      { key: "Enter" },
    );
    fireEvent.click(
      screen.getByRole("menuitem", { name: en.forum.unlockThread }),
    );
    expect(m.unlock).toHaveBeenCalledWith({
      threadId: locked.id,
      isLocked: false,
    });
  });

  it("prefills the thread editor with the original formatting syntax", () => {
    const body =
      "Read [the docs](https://example.com/docs).\n\n- Run `pnpm lint`\n- Check the output";
    m.thread = { ...thread, content: forumBodyToLexical(body) };
    render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <ThreadDetail slug={thread.slug} />
      </NextIntlClientProvider>,
    );
    fireEvent.keyDown(
      screen.getByRole("button", { name: "Actions for Build a jig" }),
      { key: "Enter" },
    );
    fireEvent.click(screen.getByRole("menuitem", { name: en.forum.edit }));
    expect(
      screen.getByRole("textbox", { name: en.forum.contentLabel }),
    ).toHaveValue(body);
    fireEvent.click(screen.getByRole("button", { name: en.forum.save }));
    expect(m.editThread).toHaveBeenCalledWith({
      threadId: thread.id,
      title: thread.title,
      content: body,
    });
  });
});
