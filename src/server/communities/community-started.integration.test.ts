// @vitest-environment node
/**
 * DB-INTEGRATION test for when a community may show in discovery
 * (`communityStartedSql`) and the reason it does not yet
 * (`communityDiscoveryStatusSql`). The two must always agree.
 *
 * Auto-skips unless RUN_DB_TESTS=1 and a local database is configured; see
 * `directory.integration.test.ts` for the command.
 */
import { eq, inArray, sql } from "drizzle-orm";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import {
  communityDiscoveryStatusSql,
  communityStartedSql,
} from "./community-started";
import { readCommunityDiscovery } from "./community-discovery";
import { HUB_SLUG } from "./hub";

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

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const NEW = 0;
const OLD = 30 * DAY;

describe.skipIf(!RUN_DB)(
  "when a community has started [DB integration]",
  () => {
    let db: typeof import("@/server/db").db;
    let schema: typeof import("@/server/db/schema");
    let suffix: string;
    let userIds: string[];
    let communityIds: string[];
    let challengeIds: number[];

    beforeAll(async () => {
      [{ db }, schema] = await Promise.all([
        import("@/server/db"),
        import("@/server/db/schema"),
      ]);
    });

    beforeEach(() => {
      suffix = `${Date.now()}${Math.floor(Math.random() * 1e6)}`;
      userIds = [];
      communityIds = [];
      challengeIds = [];
    });

    afterEach(async () => {
      for (const id of communityIds) {
        await db.execute(
          sql`delete from "public"."feed_posts" where "community_id" = ${id}`,
        );
      }
      for (const id of challengeIds) {
        await db
          .delete(schema.hackathonStaff)
          .where(eq(schema.hackathonStaff.challengeId, id));
        await db.execute(
          sql`delete from "public"."challenges" where "id" = ${id}`,
        );
      }
      if (communityIds.length > 0) {
        await db
          .delete(schema.communityMemberships)
          .where(
            inArray(schema.communityMemberships.communityId, communityIds),
          );
        await db
          .delete(schema.communities)
          .where(inArray(schema.communities.id, communityIds));
      }
      if (userIds.length > 0) {
        await db.delete(schema.user).where(inArray(schema.user.id, userIds));
      }
    });

    async function account(age: number): Promise<string> {
      const id = `it-started-${userIds.length}-${suffix}`;
      await db.insert(schema.user).values({
        id,
        email: `${id}@example.test`,
        name: id,
        createdAt: new Date(Date.now() - age),
      });
      userIds.push(id);
      return id;
    }

    async function community(createdBy: string): Promise<string> {
      const [row] = await db
        .insert(schema.communities)
        .values({
          name: `Started ${communityIds.length} ${suffix}`,
          slug: `it-started-${communityIds.length}-${suffix}`,
          createdBy,
          isListedInDirectory: true,
        })
        .returning({ id: schema.communities.id });
      communityIds.push(row!.id);
      await db
        .insert(schema.communityMemberships)
        .values({ communityId: row!.id, userId: createdBy, role: "owner" });
      return row!.id;
    }

    async function writePost(communityId: string, authorId: string) {
      await db.execute(sql`
      insert into "public"."feed_posts"
        ("content", "author_id", "author_name", "community_id", "topic_slug")
      values ('Hello', ${authorId}, 'Author', ${communityId}, 'general')`);
    }

    async function makeStaff(
      communityId: string,
      userId: string,
      grantedBy: string,
      revoked: boolean,
    ) {
      const result = await db.execute<{ id: number }>(sql`
      insert into "public"."challenges"
        ("title", "slug", "description", "type", "creator_id", "community_id")
      values ('Hackathon', ${`it-started-${challengeIds.length}-${suffix}`},
        '{}'::jsonb, 'open-ended', ${grantedBy}, ${communityId})
      returning "id"`);
      const challengeId = Number(result.rows[0]!.id);
      challengeIds.push(challengeId);
      await db.insert(schema.hackathonStaff).values({
        challengeId,
        userId,
        role: "judge",
        grantedBy,
        revokedAt: revoked ? new Date() : null,
      });
    }

    /** The status, after checking that the discovery filter says the same. */
    async function status(id: string) {
      const [row] = await db
        .select({
          status: communityDiscoveryStatusSql(),
          started: sql<boolean>`${communityStartedSql()}`,
        })
        .from(schema.communities)
        .where(eq(schema.communities.id, id));
      expect(row!.started).toBe(row!.status === "started");
      return row!.status;
    }

    type Other = {
      age: number;
      membership?: "invited" | "pending_approval" | "banned";
      staff?: "current" | "revoked";
    };
    it.each<{
      name: string;
      creator: number;
      other?: Other;
      post?: boolean;
      expected: string;
    }>([
      {
        name: "a new creator's own post does not start it",
        creator: NEW,
        post: true,
        expected: "needs_established_member",
      },
      {
        name: "a second new account does not start it",
        creator: NEW,
        other: { age: NEW },
        post: true,
        expected: "needs_established_member",
      },
      {
        name: "an established member starts a new creator's community",
        creator: NEW,
        other: { age: OLD },
        expected: "started",
      },
      {
        name: "an invitation nobody accepted does not count",
        creator: NEW,
        other: { age: OLD, membership: "invited" },
        post: true,
        expected: "needs_established_member",
      },
      {
        name: "a pending join request does not count",
        creator: NEW,
        other: { age: OLD, membership: "pending_approval" },
        post: true,
        expected: "needs_established_member",
      },
      {
        name: "hackathon staff may have been added without asking, so do not count",
        creator: NEW,
        other: { age: OLD, staff: "current" },
        post: true,
        expected: "needs_established_member",
      },
      {
        name: "removing the staff role does not make them count",
        creator: NEW,
        other: { age: OLD, staff: "revoked" },
        post: true,
        expected: "needs_established_member",
      },
      {
        name: "an established creator still needs a first sign of life",
        creator: OLD,
        expected: "needs_first_activity",
      },
      {
        name: "an established creator's first post is enough",
        creator: OLD,
        post: true,
        expected: "started",
      },
      {
        name: "an established creator's second member may be new",
        creator: OLD,
        other: { age: NEW },
        expected: "started",
      },
    ])("$name", async ({ creator, other, post, expected }) => {
      const creatorId = await account(creator);
      const id = await community(creatorId);
      if (other) {
        const otherId = await account(other.age);
        await db.insert(schema.communityMemberships).values({
          communityId: id,
          userId: otherId,
          status: other.membership ?? "active",
        });
        if (other.staff) {
          await makeStaff(id, otherId, creatorId, other.staff === "revoked");
        }
      }
      if (post) await writePost(id, creatorId);
      expect(await status(id)).toBe(expected);
    });

    it.each([
      { age: 7 * DAY + MINUTE, expected: "started" },
      { age: 7 * DAY - MINUTE, expected: "needs_established_member" },
    ])("an account counts from seven days: $expected", async (c) => {
      const creatorId = await account(c.age);
      const id = await community(creatorId);
      await writePost(id, creatorId);
      expect(await status(id)).toBe(c.expected);
    });

    it("goes by the creator, not by who holds the owner role now", async () => {
      const creatorId = await account(NEW);
      const id = await community(creatorId);
      await db
        .update(schema.communityMemberships)
        .set({ role: "member" })
        .where(eq(schema.communityMemberships.communityId, id));
      await db.insert(schema.communityMemberships).values({
        communityId: id,
        userId: await account(NEW),
        role: "owner",
      });
      await writePost(id, creatorId);
      expect(await status(id)).toBe("needs_established_member");
    });

    it("counts a member who is staff of another community's hackathon", async () => {
      const creatorId = await account(NEW);
      const id = await community(creatorId);
      const elsewhere = await community(creatorId);
      const memberId = await account(OLD);
      await db
        .insert(schema.communityMemberships)
        .values({ communityId: id, userId: memberId });
      await makeStaff(elsewhere, memberId, creatorId, false);
      expect(await status(id)).toBe("started");
    });

    it("reads the status by address, with the day the creator is established", async () => {
      const creatorId = await account(2 * DAY);
      const id = await community(creatorId);
      const [found] = await db
        .select({
          slug: schema.communities.slug,
          signedUp: schema.user.createdAt,
        })
        .from(schema.communities)
        .innerJoin(
          schema.user,
          eq(schema.user.id, schema.communities.createdBy),
        )
        .where(eq(schema.communities.id, id));
      expect(await readCommunityDiscovery(db, found!.slug)).toEqual({
        status: "needs_established_member",
        creatorEstablishedAt: new Date(found!.signedUp.getTime() + 7 * DAY),
      });

      await db
        .update(schema.communities)
        .set({ deletedAt: new Date() })
        .where(eq(schema.communities.id, id));
      expect(await readCommunityDiscovery(db, found!.slug)).toBeNull();
      expect(await readCommunityDiscovery(db, `missing-${suffix}`)).toBeNull();
    });

    it("always counts the Hub as started", async () => {
      const creatorId = await account(NEW);
      const id = await community(creatorId);
      const undo = new Error("undo");
      // Give a waiting community the Hub's address, look, and put it back.
      await expect(
        db.transaction(async (tx) => {
          await tx
            .update(schema.communities)
            .set({ slug: `it-started-old-hub-${suffix}` })
            .where(eq(schema.communities.slug, HUB_SLUG));
          await tx
            .update(schema.communities)
            .set({ slug: HUB_SLUG })
            .where(eq(schema.communities.id, id));
          const [row] = await tx
            .select({ status: communityDiscoveryStatusSql() })
            .from(schema.communities)
            .where(eq(schema.communities.id, id));
          expect(row!.status).toBe("started");
          throw undo;
        }),
      ).rejects.toBe(undo);
    });
  },
);
