import { and, eq, isNull } from "drizzle-orm";
import type { CollectionAfterChangeHook } from "payload";

import { readMentions } from "@/lib/post-mentions";
import { clipText } from "@/lib/text-utils";
import type { db as Db } from "@/server/db";
import {
  communities,
  communityMemberships,
  notifications,
} from "@/server/db/schema";
import {
  scheduleCommentEmail,
  type CommentEmailInput,
} from "@/server/notifications/post-comment-mail";
import { relationId } from "@/server/gallery/relation-id";

type Database = typeof Db;

export const COMMENT_NOTIFICATION = "post_comment";

/** `notification.title` holds 255 characters. */
const TITLE_MAX = 255;
/** Short enough that a long name does not push the message out of the title. */
const TITLE_NAME_MAX = 100;

type NewComment = {
  id: number;
  authorId: string;
  authorName?: string | null;
  mentions?: unknown;
};

type CommentedPost = {
  id: number;
  authorId?: string | null;
  communityId?: string | null;
  isDeleted?: boolean | null;
  hiddenAt?: string | null;
  video?: { key?: string | null } | null;
};

/**
 * Tells a post's author, in the app, that someone commented on it. Tells
 * no one about the author's own comment, about a deleted post or one
 * hidden for review, or when the author has left the community (they could
 * not open it). An author the comment also mentions gets the mention
 * notice, not a second one here.
 *
 * The commenter's name goes only in the title, which is shown as plain
 * text; the markdown body holds none. Returns what the email needs (null:
 * no one to tell).
 */
export async function notifyPostAuthor(
  database: Database,
  post: CommentedPost,
  comment: NewComment,
): Promise<CommentEmailInput | null> {
  const { authorId, communityId } = post;
  if (!authorId || !communityId || post.isDeleted || post.hiddenAt) return null;
  if (authorId === comment.authorId) return null;

  const [community] = await database
    .select({ slug: communities.slug, name: communities.name })
    .from(communityMemberships)
    .innerJoin(
      communities,
      eq(communities.id, communityMemberships.communityId),
    )
    .where(
      and(
        eq(communityMemberships.communityId, communityId),
        eq(communityMemberships.userId, authorId),
        eq(communityMemberships.status, "active"),
        isNull(communities.deletedAt),
      ),
    )
    .limit(1);
  if (!community) return null;

  const isVideo = Boolean(post.video?.key);
  // Text posts have no page of their own yet: the link opens the feed.
  const path = isVideo
    ? `/communities/${community.slug}/reels?v=${post.id}`
    : `/communities/${community.slug}`;
  const commenterName = comment.authorName ?? "A member";
  const mentioned = readMentions(comment.mentions).some(
    (mention) => mention.userId === authorId,
  );
  if (!mentioned) {
    await database.insert(notifications).values({
      userId: authorId,
      type: COMMENT_NOTIFICATION,
      title: clipText(
        `${clipText(commenterName, TITLE_NAME_MAX)} commented on your ${isVideo ? "video" : "post"} in ${community.name}`,
        TITLE_MAX,
      ),
      content: "Open it to read the comment and reply.",
      communityId,
      metadata: {
        postId: post.id,
        commentId: comment.id,
        reviewPath: path,
        linkLabel: isVideo ? "Watch the video" : "Open the feed",
      },
    });
  }
  return {
    recipientId: authorId,
    postId: post.id,
    commentId: comment.id,
    communityId,
    mail: { commenterName, communityName: community.name, isVideo },
    path,
  };
}

/**
 * Tells the post's author about each new comment, in the app and (after
 * the response) by email. A hook, so every way of writing a comment does
 * it. A failure to notify never fails the comment: it is logged.
 */
export function notifyPostAuthorAfterComment(
  getDatabase: () => Promise<Database> = async () =>
    (await import("@/server/db")).db,
): CollectionAfterChangeHook {
  return async ({ doc, operation, req }) => {
    if (operation !== "create") return;
    const comment = doc as NewComment & {
      post: number | { id: number };
    };
    try {
      const postId = relationId(comment.post);
      if (postId === null) return;
      // Without `req`: Payload rolls back the caller's transaction when a
      // read fails, and that one is still saving the comment.
      const post = await req.payload.findByID({
        collection: "feed-posts",
        id: postId,
        depth: 0,
      });
      const database = await getDatabase();
      const email = await notifyPostAuthor(database, post, comment);
      if (email) await scheduleCommentEmail(database, email);
    } catch (error) {
      console.error("[feed-comments] failed to notify the post author", error);
    }
  };
}
