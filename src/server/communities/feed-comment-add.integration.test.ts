// @vitest-environment node
/**
 * DB-INTEGRATION test for commenting on a feed post (`feed.addComment`).
 * Proves, against a REAL local DB + Payload, that a member's comment on
 * another member's post is saved and counted.
 *
 * Auto-skips unless RUN_DB_TESTS=1 and a local database is configured:
 *
 *   RUN_DB_TESTS=1 SKIP_ENV_VALIDATION=1 PAYLOAD_PUSH=false \
 *     NEON_LOCAL_PROXY=127.0.0.1:5433 \
 *     DATABASE_URL=postgres://postgres:postgres@127.0.0.1:55432/aitcom_test \
 *     pnpm exec vitest run src/server/communities/feed-comment-add.integration.test.ts
 */

import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";

// Comment emails go through a fake: what would be sent, never sent.
const mail = vi.hoisted(() => ({ send: vi.fn(async () => true) }));
vi.mock("@/server/email", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/server/email")>()),
  sendPostCommentEmail: mail.send,
}));

function looksLikeCloudNeon(url: string): boolean {
  return /neon\.tech|neon\.build|pooler\.[^/]*\.neon/i.test(url);
}
function isLocalDbConfigured(): boolean {
  if (process.env.RUN_DB_TESTS !== "1") return false;
  const dbUrl = process.env.DATABASE_URL?.trim() ?? "";
  if (dbUrl && looksLikeCloudNeon(dbUrl)) return false;
  return /(@|\/\/)(localhost|127\.0\.0\.1|0\.0\.0\.0|db|postgres|host\.docker\.internal)(:|\/)/i.test(
    dbUrl,
  );
}
const RUN_DB = isLocalDbConfigured();

describe.skipIf(!RUN_DB)("feed.addComment [DB integration]", () => {
  type Mods = {
    db: typeof import("@/server/db").db;
    schema: typeof import("@/server/db/schema");
    createCaller: typeof import("@/server/api/root").createCaller;
    getPayloadClient: typeof import("@/server/payload").getPayloadClient;
    inArray: typeof import("drizzle-orm").inArray;
  };
  let m: Mods;
  let fx: {
    authorId: string;
    memberId: string;
    communityId: string;
    postId: number;
  };

  beforeAll(async () => {
    const [{ db }, schema, { createCaller }, { getPayloadClient }, drizzle] =
      await Promise.all([
        import("@/server/db"),
        import("@/server/db/schema"),
        import("@/server/api/root"),
        import("@/server/payload"),
        import("drizzle-orm"),
      ]);
    m = {
      db,
      schema,
      createCaller,
      getPayloadClient,
      inArray: drizzle.inArray,
    };
    if (looksLikeCloudNeon(process.env.DATABASE_URL ?? "")) {
      throw new Error("Refusing to run against a cloud Neon DATABASE_URL.");
    }
  });

  beforeEach(async () => {
    mail.send.mockClear();
    const { db, schema } = m;
    const suffix = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
    const authorId = `it-comment-a-${suffix}`;
    const memberId = `it-comment-m-${suffix}`;
    await db.insert(schema.user).values([
      { id: authorId, email: `${authorId}@example.test`, name: authorId },
      { id: memberId, email: `${memberId}@example.test`, name: memberId },
    ]);
    const [community] = await db
      .insert(schema.communities)
      .values({
        name: `Comment ${suffix}`,
        slug: `it-comment-${suffix}`,
        createdBy: authorId,
      })
      .returning({ id: schema.communities.id });
    await db.insert(schema.communityMemberships).values([
      { communityId: community!.id, userId: authorId, role: "owner" },
      { communityId: community!.id, userId: memberId, role: "member" },
    ]);
    const payload = await m.getPayloadClient();
    const post = await payload.create({
      collection: "feed-posts",
      data: {
        content: "Hey everyone :)",
        authorId,
        authorName: "Author",
        communityId: community!.id,
        topicSlug: "general",
        likeCount: 0,
        commentCount: 0,
        visibility: "community",
      },
    });
    fx = { authorId, memberId, communityId: community!.id, postId: post.id };
  });

  afterEach(async () => {
    const { db, schema, inArray } = m;
    const payload = await m.getPayloadClient();
    try {
      await payload.delete({
        collection: "feed-comments",
        where: { post: { equals: fx.postId } },
      });
      await payload.delete({ collection: "feed-posts", id: fx.postId });
    } catch {
      // Best-effort teardown.
    }
    const people = [fx.authorId, fx.memberId];
    await db
      .delete(schema.notifications)
      .where(inArray(schema.notifications.userId, people));
    await db
      .delete(schema.hubMailPrefs)
      .where(inArray(schema.hubMailPrefs.userId, people));
    await db
      .delete(schema.communityMemberships)
      .where(
        inArray(schema.communityMemberships.communityId, [fx.communityId]),
      );
    await db
      .delete(schema.communities)
      .where(inArray(schema.communities.id, [fx.communityId]));
    await db
      .delete(schema.user)
      .where(inArray(schema.user.id, [fx.authorId, fx.memberId]));
  });

  it("saves a member's comment on another member's post and counts it", async () => {
    const member = m.createCaller({
      db: m.db,
      session: { user: { id: fx.memberId, name: "Member" } } as never,
      headers: new Headers(),
    });

    const comment = await member.feed.addComment({
      postId: fx.postId,
      content: "Hey hey!!! welcome",
    });

    expect(comment.content).toBe("Hey hey!!! welcome");
    const payload = await m.getPayloadClient();
    const post = await payload.findByID({
      collection: "feed-posts",
      id: fx.postId,
      depth: 0,
    });
    expect(post.commentCount).toBe(1);
  }, 20_000);

  const commentAs = (userId: string, name: string, content: string) =>
    m
      .createCaller({
        db: m.db,
        session: { user: { id: userId, name } } as never,
        headers: new Headers(),
      })
      .feed.addComment({ postId: fx.postId, content });

  const noticesOf = (userId: string) =>
    m.db
      .select()
      .from(m.schema.notifications)
      .where(m.inArray(m.schema.notifications.userId, [userId]));

  it("tells the post's author about a comment, in the app and by email", async () => {
    const comment = await commentAs(fx.memberId, "Member", "Welcome!");

    const notices = await noticesOf(fx.authorId);
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({
      type: "post_comment",
      communityId: fx.communityId,
      metadata: { postId: fx.postId, commentId: comment.id },
    });
    expect(notices[0]!.title).toMatch(/^Member commented on your post in /);
    expect(mail.send).toHaveBeenCalledTimes(1);
    expect(mail.send).toHaveBeenCalledWith(
      `${fx.authorId}@example.test`,
      expect.objectContaining({
        mail: expect.objectContaining({ commenterName: "Member" }),
      }),
    );
    expect(await noticesOf(fx.memberId)).toHaveLength(0);
  }, 20_000);

  it("shortens a title that is too long to store, and still emails", async () => {
    // Both names at the longest their columns allow.
    await m.db
      .update(m.schema.communities)
      .set({ name: "C".repeat(100) })
      .where(m.inArray(m.schema.communities.id, [fx.communityId]));
    await commentAs(fx.memberId, "N".repeat(255), "Hello");
    const notices = await noticesOf(fx.authorId);
    expect(notices).toHaveLength(1);
    expect(notices[0]!.title.length).toBeLessThanOrEqual(255);
    expect(mail.send).toHaveBeenCalledTimes(1);
  }, 20_000);

  it("says nothing about the author's own comment", async () => {
    await commentAs(fx.authorId, "Author", "One more thing");
    expect(await noticesOf(fx.authorId)).toHaveLength(0);
    expect(mail.send).not.toHaveBeenCalled();
  }, 20_000);

  it("emails once an hour per post, and still shows every notice", async () => {
    await commentAs(fx.memberId, "Member", "First");
    await commentAs(fx.memberId, "Member", "Second");
    expect(await noticesOf(fx.authorId)).toHaveLength(2);
    expect(mail.send).toHaveBeenCalledTimes(1);
  }, 20_000);

  it("frees the claim of an email that failed, so the next one goes out", async () => {
    mail.send.mockResolvedValueOnce(false);
    await commentAs(fx.memberId, "Member", "First");
    await commentAs(fx.memberId, "Member", "Second");
    expect(mail.send).toHaveBeenCalledTimes(2);
  }, 20_000);

  it("sends no email to an author who turned comment mail off", async () => {
    await m.db
      .insert(m.schema.hubMailPrefs)
      .values({ userId: fx.authorId, postComment: false });
    await commentAs(fx.memberId, "Member", "Hello");
    expect(await noticesOf(fx.authorId)).toHaveLength(1);
    expect(mail.send).not.toHaveBeenCalled();
  }, 20_000);

  it("tells no one when the author has left the community", async () => {
    await m.db
      .delete(m.schema.communityMemberships)
      .where(m.inArray(m.schema.communityMemberships.userId, [fx.authorId]));
    await commentAs(fx.memberId, "Member", "Hello");
    expect(await noticesOf(fx.authorId)).toHaveLength(0);
    expect(mail.send).not.toHaveBeenCalled();
  }, 20_000);

  it("gives an author the comment mentions one notice, not two", async () => {
    await m
      .createCaller({
        db: m.db,
        session: { user: { id: fx.memberId, name: "Member" } } as never,
        headers: new Headers(),
      })
      .feed.addComment({
        postId: fx.postId,
        content: `Hi @${fx.authorId}`,
        mentions: [fx.authorId],
      });
    const notices = await noticesOf(fx.authorId);
    expect(notices.map((n) => n.type)).toEqual(["post_mention"]);
    expect(mail.send).toHaveBeenCalledTimes(1);
  }, 20_000);
});
