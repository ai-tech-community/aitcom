import { sql } from "@payloadcms/db-postgres";
import type { ForumReply, ForumThread } from "@/payload-types";
import type { Where } from "payload";

import type { getPayloadClient } from "@/server/payload";

type Payload = Awaited<ReturnType<typeof getPayloadClient>>;

/**
 * Replies a reader may see. `is_deleted` is set by soft-delete; the row
 * stays in the table, so every list has to ask for this explicitly.
 * `reply_count` on the thread is a stored cache of this same set. A delete
 * that does not recount leaves the cache stale, so readers ask again
 * instead of trusting the column.
 */
export function liveForumRepliesWhere(threadId: number): Where {
  return {
    and: [
      { thread: { equals: threadId } },
      { isDeleted: { not_equals: true } },
    ],
  };
}

async function countLiveReplies(payload: Payload, threadId: number) {
  const { totalDocs } = await payload.count({
    collection: "forum-replies",
    where: liveForumRepliesWhere(threadId),
  });
  return totalDocs;
}

export async function liveReplyCounts(
  payload: Payload,
  threadIds: readonly number[],
): Promise<Map<number, number>> {
  const counts = new Map<number, number>();
  await Promise.all(
    threadIds.map(async (threadId) => {
      counts.set(threadId, await countLiveReplies(payload, threadId));
    }),
  );
  return counts;
}

export type ForumReplyActivity = Pick<ForumReply, "authorName" | "createdAt">;

type ReplySummaryRow = {
  threadId: number;
  replyCount: number;
  authorName?: ForumReply["authorName"];
  createdAt?: Date | string;
};

/** These threads have already passed the same read permissions as getReplies. */
export async function withLiveForumReplySummaries(
  payload: Payload,
  threads: readonly ForumThread[],
  includeLastReply: boolean,
): Promise<(ForumThread & { lastReply?: ForumReplyActivity | null })[]> {
  if (threads.length === 0) return [];
  const ids = sql.join(
    threads.map(({ id }) => sql`${id}`),
    sql`, `,
  );
  // The same null-inclusive soft-delete filter as liveForumRepliesWhere.
  const liveReplies = sql`
    FROM "forum_replies"
    WHERE "thread_id" IN (${ids}) AND "is_deleted" IS NOT TRUE
  `;
  const { rows } = await payload.db.drizzle.execute<ReplySummaryRow>(
    includeLastReply
      ? sql`
          SELECT DISTINCT ON ("thread_id") "thread_id" AS "threadId",
            count(*) OVER (PARTITION BY "thread_id")::int AS "replyCount",
            "author_name" AS "authorName", "created_at" AS "createdAt"
          ${liveReplies}
          ORDER BY "thread_id", "created_at" DESC, "id" DESC
        `
      : sql`
          SELECT "thread_id" AS "threadId", count(*)::int AS "replyCount"
          ${liveReplies}
          GROUP BY "thread_id"
        `,
  );
  const summaries = new Map(rows.map((row) => [row.threadId, row]));
  return threads.map((thread) => {
    const summary = summaries.get(thread.id);
    const counted = { ...thread, replyCount: summary?.replyCount ?? 0 };
    if (!includeLastReply) return counted;
    return {
      ...counted,
      lastReply: summary?.createdAt
        ? {
            authorName: summary.authorName,
            createdAt: new Date(summary.createdAt).toISOString(),
          }
        : null,
    };
  });
}
