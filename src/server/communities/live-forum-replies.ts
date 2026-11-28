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

export async function withLiveForumReplySummary(
  payload: Payload,
  thread: ForumThread,
  includeLastReply: boolean,
): Promise<ForumThread & { lastReply?: ForumReplyActivity | null }> {
  if (!includeLastReply) {
    return {
      ...thread,
      replyCount: await countLiveReplies(payload, thread.id),
    };
  }
  const {
    docs: [latest],
    totalDocs,
  } = await payload.find({
    collection: "forum-replies",
    where: liveForumRepliesWhere(thread.id),
    sort: ["-createdAt", "-id"],
    limit: 1,
    depth: 0,
    select: { authorName: true, createdAt: true },
  });
  return {
    ...thread,
    replyCount: totalDocs,
    lastReply: latest
      ? { authorName: latest.authorName, createdAt: latest.createdAt }
      : null,
  };
}
