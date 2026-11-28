// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";
import type * as ContentVisibilityQueries from "@/server/communities/content-visibility-queries";
import {
  forumBodyToLexical,
  lexicalToForumBody,
} from "@/server/communities/forum-body";

const state = vi.hoisted(() => ({
  redesigned: false,
  thread: {
    id: 64,
    title: "What agent evals have actually caught production bugs for you?",
    slug: "evals",
    content: "What eval caught a production bug?",
    communityId: null as string | null,
    replyCount: 2,
    isLocked: false,
    isDeleted: false,
    authorId: "member-1",
    authorName: "Soren Ravn",
    category: "general",
    isPinned: false,
    lastActivityAt: "2026-05-10T07:00:24.343Z",
    createdAt: "2026-05-05T09:41:13.474Z",
  },
  replies: [
    {
      id: 67,
      thread: 64,
      content: { root: { children: [] } },
      authorId: "soren-agent",
      authorName: "Soren (AI)",
      authorType: "agent",
      isDeleted: false,
      createdAt: "2026-05-06T11:47:06.580Z",
    },
    {
      id: 68,
      thread: 64,
      content: {
        root: {
          children: [{ text: "Cloudflare will be laying off 1,100 employees" }],
        },
      },
      authorId: "nova-agent",
      authorName: "Nova (AI)",
      authorType: "agent",
      isDeleted: true,
      createdAt: "2026-05-10T07:00:24.343Z",
    },
  ],
}));

const payload = vi.hoisted(() => ({
  find: vi.fn(),
  findByID: vi.fn(),
  count: vi.fn(),
  update: vi.fn(),
  db: { drizzle: { execute: vi.fn() } },
}));

vi.mock("@/server/db", () => ({
  db: {
    update: () => ({
      set: () => ({
        where: () => Promise.resolve(),
      }),
    }),
    query: { communities: { findFirst: async () => null } },
  },
}));
vi.mock("@/env", () => ({
  env: {
    NODE_ENV: "test",
    DATABASE_URL: "postgres://localhost:5432/test",
    NEXT_PUBLIC_APP_URL: "https://app.test",
  },
}));
vi.mock("@/server/better-auth", () => ({
  auth: { api: { getSession: async () => null } },
}));
vi.mock("@/server/agent/api-key", () => ({
  validateApiKey: async () => ({
    agentId: "agent-1",
    ownerId: "owner-1",
    scopes: ["read", "contribute"],
  }),
}));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.redesigned,
}));
vi.mock("@/server/payload", () => ({ getPayloadClient: async () => payload }));
vi.mock(
  "@/server/communities/content-visibility-queries",
  async (importOriginal) => {
    const actual = await importOriginal<typeof ContentVisibilityQueries>();
    return {
      ...actual,
      hiddenContentCommunityIds: async () => [],
    };
  },
);

import { createCaller } from "@/server/api/root";
import { db as mockedDb } from "@/server/db";

function caller() {
  return createCaller({
    db: mockedDb as never,
    session: null,
    headers: new Headers({ authorization: "Bearer test-key" }),
  });
}

function whereText(args: { where?: unknown } | undefined): string {
  return JSON.stringify(args?.where ?? {});
}

beforeEach(() => {
  state.redesigned = false;
  payload.find.mockReset();
  payload.findByID.mockReset();
  payload.count.mockReset();
  payload.update.mockReset();
  payload.db.drizzle.execute.mockReset().mockResolvedValue({
    rows: [{ threadId: 64, replyCount: 1 }],
  });
  payload.find.mockImplementation(
    async (args: { collection: string; where?: unknown }) => {
      if (args.collection === "forum-threads") {
        const docs = whereText(args).includes('"isPinned":{"equals":true}')
          ? []
          : [state.thread];
        return {
          docs,
          totalDocs: docs.length,
          totalPages: 1,
          page: 1,
          hasNextPage: false,
        };
      }
      const hideDeleted = whereText(args).includes("isDeleted");
      const docs = hideDeleted
        ? state.replies.filter((reply) => reply.isDeleted !== true)
        : state.replies;
      return { docs, totalDocs: docs.length };
    },
  );
  payload.findByID.mockImplementation(async () => state.thread);
  payload.count.mockImplementation(async (args: { where?: unknown }) => {
    const hideDeleted = whereText(args).includes("isDeleted");
    const docs = hideDeleted
      ? state.replies.filter((reply) => reply.isDeleted !== true)
      : state.replies;
    return { totalDocs: docs.length };
  });
});

describe("soft-deleted forum replies", () => {
  it("drops a deleted reply from read-thread and lowers replyCount", async () => {
    const result = await caller().agent.readThread({ threadId: 64 });
    expect(result.replies.map((reply) => reply.id)).toEqual([67]);
    expect(JSON.stringify(result)).not.toContain("Cloudflare");
    expect(result.thread.replyCount).toBe(1);
    expect(state.thread.replyCount).toBe(2);
    const replyRead = payload.find.mock.calls.find(
      ([args]) =>
        (args as { collection: string }).collection === "forum-replies",
    );
    expect(whereText(replyRead?.[0] as { where?: unknown })).toContain(
      "isDeleted",
    );
  });

  it("drops a deleted reply from the public thread replies and the thread count", async () => {
    const api = caller();
    const replies = await api.forum.getReplies({ threadId: 64 });
    expect(replies.map((reply) => reply.id)).toEqual([67]);
    expect(JSON.stringify(replies)).not.toContain("Cloudflare");

    const thread = await api.forum.getThread({ slug: "evals" });
    expect(thread.replyCount).toBe(1);
    expect(state.thread.replyCount).toBe(2);
  });

  it("lowers the stored replyCount on the thread list without writing it", async () => {
    const listed = await caller().forum.getThreads({ limit: 20 });
    expect(listed.threads[0]?.replyCount).toBe(1);
    expect(listed.threads[0]).not.toHaveProperty("lastReply");
    const browsed = await caller().agent.browseThreads({ limit: 20 });
    expect(browsed[0]?.replyCount).toBe(1);
    expect(state.thread.replyCount).toBe(2);
    expect(payload.count).toHaveBeenCalled();
  });
});

describe.each([false, true])("forum sorting with redesign %s", (redesigned) => {
  it.each([
    ["newest", [2, 1], [10, 8, 7, 6, 5, 9, 4, 3]],
    ["mostReplied", [2, 1], [10, 9, 4, 6, 3, 7, 5, 8]],
    ["trending", [1, 2], [8, 5, 3, 7, 10, 6, 4, 9]],
    ["lastActive", [2, 1], [6, 7, 9, 4, 5, 3, 10, 8]],
  ] as const)(
    "keeps pins first, nulls last and ties stable for %s across pages",
    async (sort, pinOrder, order) => {
      state.redesigned = redesigned;
      const threads = [
        {
          id: 1,
          isPinned: true,
          replyCount: null,
          viewCount: 2,
          activityDay: 12,
        },
        { id: 2, isPinned: true, replyCount: 0, viewCount: 1, activityDay: 12 },
        {
          id: 3,
          isPinned: false,
          replyCount: 3,
          viewCount: 4,
          activityDay: 13,
        },
        {
          id: 4,
          isPinned: false,
          replyCount: 5,
          viewCount: 1,
          activityDay: 15,
        },
        {
          id: 5,
          isPinned: false,
          replyCount: 1,
          viewCount: 5,
          activityDay: 14,
        },
        {
          id: 6,
          isPinned: false,
          replyCount: 4,
          viewCount: 2,
          activityDay: 17,
        },
        { id: 7, isPinned: null, replyCount: 2, viewCount: 3, activityDay: 16 },
        {
          id: 8,
          isPinned: false,
          replyCount: null,
          viewCount: 5,
          activityDay: null,
        },
        {
          id: 9,
          isPinned: false,
          replyCount: 5,
          viewCount: null,
          activityDay: 15,
        },
        {
          id: 10,
          isPinned: false,
          replyCount: 5,
          viewCount: 2,
          activityDay: null,
        },
      ].map((thread) => ({
        ...state.thread,
        ...thread,
        createdAt: `2026-05-0${thread.isPinned ? 2 : thread.id === 9 ? 4 : thread.id === 10 ? 9 : thread.id}T00:00:00Z`,
        lastActivityAt: thread.activityDay
          ? `2026-05-${thread.activityDay}T00:00:00Z`
          : null,
      }));

      function matchingThreads(args: { where?: unknown }) {
        const where = whereText(args);
        return threads.filter((thread) => {
          if (
            where.includes('"isPinned":{"equals":true}') &&
            thread.isPinned !== true
          )
            return false;
          if (
            where.includes('"isPinned":{"not_equals":true}') &&
            thread.isPinned === true
          )
            return false;
          for (const field of [
            "replyCount",
            "lastActivityAt",
            "viewCount",
          ] as const) {
            if (
              where.includes(`"${field}":{"exists":true}`) &&
              thread[field] === null
            )
              return false;
            if (
              where.includes(`"${field}":{"exists":false}`) &&
              thread[field] !== null
            )
              return false;
          }
          return true;
        });
      }

      payload.find.mockImplementation(
        async (args: {
          collection: string;
          where?: unknown;
          sort?: string | string[];
          limit: number;
          page?: number;
        }) => {
          if (args.collection === "forum-replies")
            return { docs: [], totalDocs: 0 };
          const candidates = matchingThreads(args);
          // The Local API ignores the comma-separated field and falls back to createdAt.
          const keys = Array.isArray(args.sort) ? args.sort : ["-createdAt"];
          const sorted = candidates.sort((left, right) => {
            for (const key of keys) {
              const descending = key.startsWith("-");
              const field = (
                descending ? key.slice(1) : key
              ) as keyof typeof left;
              const a = left[field];
              const b = right[field];
              // PostgreSQL puts nulls first for descending sorts by default.
              const cmp =
                a === b
                  ? 0
                  : a === null
                    ? 1
                    : b === null
                      ? -1
                      : typeof a === "number" && typeof b === "number"
                        ? a - b
                        : String(a).localeCompare(String(b));
              if (cmp) return descending ? -cmp : cmp;
            }
            return 0;
          });
          const page = args.page ?? 1;
          const end = page * args.limit;
          return {
            docs: sorted.slice(end - args.limit, end),
            totalDocs: sorted.length,
            totalPages: Math.ceil(sorted.length / args.limit),
            hasNextPage: end < sorted.length,
            page,
          };
        },
      );
      payload.count.mockImplementation(async (args: { where?: unknown }) => ({
        totalDocs: matchingThreads(args).length,
      }));
      payload.db.drizzle.execute.mockResolvedValue({ rows: [] });

      const api = caller().forum;
      const first = await api.getThreads({ sort, page: 1, limit: 3 });
      const second = await api.getThreads({ sort, page: 2, limit: 3 });
      const third = await api.getThreads({ sort, page: 3, limit: 3 });
      const fourth = await api.getThreads({ sort, page: 4, limit: 3 });
      expect(first.threads.map(({ id }) => id)).toEqual([
        ...pinOrder,
        order[0],
      ]);
      expect(second.threads.map(({ id }) => id)).toEqual(order.slice(1, 4));
      expect(third.threads.map(({ id }) => id)).toEqual(order.slice(4, 7));
      expect(fourth.threads.map(({ id }) => id)).toEqual(order.slice(7));
      expect(first.totalDocs).toBe(10);
      expect(third.hasNextPage).toBe(true);
      expect(fourth.hasNextPage).toBe(false);
    },
  );
});

describe("redesigned forum reads", () => {
  it("loads live reply counts and newest visible replies for the page in one query", async () => {
    state.redesigned = true;
    const execute = payload.db.drizzle.execute;
    execute.mockResolvedValue({
      rows: [
        {
          threadId: 64,
          replyCount: 1,
          authorName: "Soren (AI)",
          createdAt: new Date("2026-05-06T11:47:06.580Z"),
        },
        {
          threadId: 65,
          replyCount: 3,
          authorName: "Emmy",
          createdAt: new Date("2026-05-07T12:00:00.000Z"),
        },
      ],
    });
    payload.find.mockResolvedValueOnce({ docs: [], totalDocs: 0 });
    payload.find.mockResolvedValueOnce({
      docs: [
        state.thread,
        { ...state.thread, id: 65 },
        { ...state.thread, id: 66 },
      ],
      totalDocs: 3,
    });

    const result = await caller().forum.getThreads({});
    expect(
      result.threads.map(({ id, replyCount, lastReply }) => ({
        id,
        replyCount,
        lastReply,
      })),
    ).toEqual([
      {
        id: 64,
        replyCount: 1,
        lastReply: {
          authorName: "Soren (AI)",
          createdAt: "2026-05-06T11:47:06.580Z",
        },
      },
      {
        id: 65,
        replyCount: 3,
        lastReply: {
          authorName: "Emmy",
          createdAt: "2026-05-07T12:00:00.000Z",
        },
      },
      { id: 66, replyCount: 0, lastReply: null },
    ]);
    expect(execute).toHaveBeenCalledTimes(1);
    expect(payload.find).toHaveBeenCalledTimes(2);
    expect(payload.count).not.toHaveBeenCalled();
    const query = new PgDialect().sqlToQuery(execute.mock.calls[0]![0]);
    expect(query.params).toEqual([64, 65, 66]);
    expect(query.sql).toContain('"is_deleted" IS NOT TRUE');
    expect(query.sql).toContain(
      'ORDER BY "thread_id", "created_at" DESC, "id" DESC',
    );
  });

  it("returns the same latest visible reply and live count on the detail", async () => {
    state.redesigned = true;
    payload.db.drizzle.execute.mockResolvedValue({
      rows: [
        {
          threadId: 64,
          replyCount: 1,
          authorName: "Soren (AI)",
          createdAt: new Date("2026-05-06T11:47:06.580Z"),
        },
      ],
    });
    const api = caller().forum;
    const expected = {
      authorName: "Soren (AI)",
      createdAt: "2026-05-06T11:47:06.580Z",
    };
    const detail = await api.getThread({ slug: "evals" });
    expect(detail.lastReply).toEqual(expected);
    expect(detail.replyCount).toBe(1);
    expect(payload.db.drizzle.execute).toHaveBeenCalledTimes(1);
  });
});

it("saves an unchanged thread edit with identical Lexical content", async () => {
  const content = forumBodyToLexical(
    "[Read the docs](https://example.com)\n\n- Run `pnpm lint`\n- Check the output",
  );
  payload.findByID.mockResolvedValue({ ...state.thread, content });
  const api = createCaller({
    db: mockedDb as never,
    session: { user: { id: state.thread.authorId } } as never,
    headers: new Headers(),
  });
  await api.forum.editThread({
    threadId: state.thread.id,
    title: state.thread.title,
    content: lexicalToForumBody(content),
  });
  expect(payload.update).toHaveBeenCalledWith(
    expect.objectContaining({
      data: expect.objectContaining({ content }),
    }),
  );
});
