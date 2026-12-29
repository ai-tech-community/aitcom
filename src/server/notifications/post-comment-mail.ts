import { and, eq, gt, sql } from "drizzle-orm";
import { after } from "next/server";

import { NOTIFICATION_SETTINGS_HREF } from "@/lib/dashboard-routes";
import { getEmailBrand } from "@/server/communities/email-brand";
import type { db as DbInstance } from "@/server/db";
import { hubMailPrefs, postCommentMailLog, user } from "@/server/db/schema";
import { sendPostCommentEmail } from "@/server/email";

import type { HubMailLocale } from "./hub-dm-mail-copy";
import { pinHubConversationUrl } from "./hub-dm-mail";
import { canSendHubMail, resolveHubMailPrefs } from "./hub-mail-prefs";
import type { PostCommentMail } from "./post-comment-mail-copy";

type DB = typeof DbInstance;

/**
 * A busy post emails its author once in this window. Best effort, like the
 * daily cap: comments saved at the same moment can each pass the check.
 */
export const COMMENT_MAIL_POST_WINDOW_MS = 60 * 60 * 1000;
/** At most this many comment emails to one author a day, over all posts. */
export const COMMENT_MAIL_DAILY_CAP = 20;
const DAY_MS = 24 * 60 * 60 * 1000;

export type CommentEmailInput = {
  /** The post's author: who the email goes to. */
  recipientId: string;
  postId: number;
  commentId: number;
  communityId: string;
  mail: PostCommentMail;
  /** Where the post is, without a locale ("/communities/…"). */
  path: string;
  /** Members have no stored language yet: English until they do. */
  locale?: HubMailLocale;
};

/**
 * Emails a post's author about a comment, unless they turned comment mail
 * off (on by default) or a limit is reached; the in-app notice arrives
 * either way. The email is claimed first in `post_comment_mail_log` (one
 * per comment) and released if sending fails. Returns whether it was sent.
 */
export async function emailPostAuthor(
  db: DB,
  input: CommentEmailInput,
  send: typeof sendPostCommentEmail = sendPostCommentEmail,
  now: Date = new Date(),
): Promise<boolean> {
  const [recipient] = await db
    .select({ email: user.email, postComment: hubMailPrefs.postComment })
    .from(user)
    .leftJoin(hubMailPrefs, eq(hubMailPrefs.userId, user.id))
    .where(eq(user.id, input.recipientId))
    .limit(1);
  if (!recipient) return false;
  // No prefs row: the defaults (comment mail on).
  const prefs = resolveHubMailPrefs(
    recipient.postComment === null
      ? null
      : { postComment: recipient.postComment },
  );
  if (!canSendHubMail(prefs, "postComment")) return false;

  const [recent] = await db
    .select({
      thisPost: sql<number>`count(*) filter (where ${postCommentMailLog.postId} = ${input.postId} and ${postCommentMailLog.createdAt} > ${new Date(now.getTime() - COMMENT_MAIL_POST_WINDOW_MS)})::int`,
      today: sql<number>`count(*)::int`,
    })
    .from(postCommentMailLog)
    .where(
      and(
        eq(postCommentMailLog.userId, input.recipientId),
        gt(postCommentMailLog.createdAt, new Date(now.getTime() - DAY_MS)),
      ),
    );
  if (recent && (recent.thisPost > 0 || recent.today >= COMMENT_MAIL_DAILY_CAP))
    return false;

  const locale = input.locale ?? "en";
  const brand = await getEmailBrand(db, input.communityId);
  const [claimed] = await db
    .insert(postCommentMailLog)
    .values({
      userId: input.recipientId,
      postId: input.postId,
      commentId: input.commentId,
    })
    .onConflictDoNothing()
    .returning({ id: postCommentMailLog.id });
  if (!claimed) return false;

  let sent = false;
  try {
    sent = await send(recipient.email, {
      locale,
      mail: brand ? { ...input.mail, brand } : input.mail,
      urls: {
        post: pinHubConversationUrl(`/${locale}${input.path}`),
        manage: pinHubConversationUrl(
          `/${locale}${NOTIFICATION_SETTINGS_HREF}`,
        ),
      },
    });
  } catch (error) {
    console.error("[post-comment-mail] send failed", error);
  }
  if (!sent) {
    // Not sent: free the claim, so it does not count towards the limits.
    await db
      .delete(postCommentMailLog)
      .where(eq(postCommentMailLog.id, claimed.id));
  }
  return sent;
}

/**
 * Sends the comment email after the response, so commenting never waits on
 * it, while the platform keeps the function alive until it is out. Outside
 * a request (scripts, tests) it runs now and is awaited.
 */
export async function scheduleCommentEmail(
  db: DB,
  input: CommentEmailInput,
): Promise<void> {
  const run = () =>
    emailPostAuthor(db, input).catch((error: unknown) => {
      console.error("[post-comment-mail] scheduled send failed", error);
      return false;
    });
  try {
    after(() => run());
  } catch {
    await run();
  }
}
