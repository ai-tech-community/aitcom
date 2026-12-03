// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { inArray } from "drizzle-orm";

const RUN_DB =
  process.env.RUN_DB_TESTS === "1" &&
  /(@|\/\/)(localhost|127\.0\.0\.1|postgres)(:|\/)/i.test(
    process.env.DATABASE_URL ?? "",
  );

describe.skipIf(!RUN_DB)("portfolio reach [DB integration]", () => {
  const ownerId = `reach-${Date.now()}`;
  const emptyId = `${ownerId}-empty`;

  async function modules() {
    const [{ db }, schema] = await Promise.all([
      import("@/server/db"),
      import("@/server/db/schema"),
    ]);
    return { db, schema };
  }

  beforeAll(async () => {
    const { db, schema } = await modules();
    await db.insert(schema.user).values(
      [ownerId, emptyId].map((id) => ({
        id,
        email: `${id}@example.org`,
        name: id,
        emailVerified: true,
      })),
    );
    await db.insert(schema.memberProfiles).values(
      [ownerId, emptyId].map((id) => ({
        userId: id,
        displayName: id,
        isPublic: true,
      })),
    );
    const piece = (title: string, day: number) => ({
      ownerId,
      title,
      description: title,
      images: [`/api/media/file/${title}.jpg`],
      createdAt: new Date(Date.UTC(2026, 0, day)),
    });
    await db
      .insert(schema.portfolioPieces)
      .values([
        { ...piece("featured", 1), featured: true, available: true },
        piece("older", 2),
        piece("newer", 3),
      ]);
  });

  afterAll(async () => {
    const { db, schema } = await modules();
    await db
      .delete(schema.memberProfiles)
      .where(inArray(schema.memberProfiles.userId, [ownerId, emptyId]));
    await db
      .delete(schema.user)
      .where(inArray(schema.user.id, [ownerId, emptyId]));
  });

  async function portfolioOf(userId: string, limit: number) {
    const { db } = await modules();
    const { loadProfileWork } = await import("./profile-work");
    const payload = { find: async () => ({ docs: [] }) };
    const work = await loadProfileWork(
      { db, payload: payload as never },
      { userId, viewerId: null, locale: "en", limit },
    );
    return work.portfolio;
  }

  it("shows the featured piece first, then the newest, within the limit", async () => {
    const list = await portfolioOf(ownerId, 2);
    expect(list.items.map((piece) => piece.title)).toEqual([
      "featured",
      "newer",
    ]);
    expect(list.hasMore).toBe(true);
    expect(list.items[0]).toMatchObject({ available: true, featured: true });
  });

  it("shows nothing for a member without pieces", async () => {
    expect(await portfolioOf(emptyId, 2)).toEqual({
      items: [],
      hasMore: false,
    });
  });

  it("marks only members with a portfolio in the directory", async () => {
    const { db } = await modules();
    const { loadPublicRoster } = await import("./public-roster-read");
    const { items } = await loadPublicRoster(db, {
      search: ownerId,
      cursor: 0,
      limit: 10,
      view: "directory",
    });
    const portfolios = new Map(
      items.map((member) => [member.profile.userId, member.portfolio]),
    );
    expect(portfolios.get(ownerId)).toEqual({ available: true });
    expect(portfolios.has(emptyId)).toBe(true);
    expect(portfolios.get(emptyId)).toBeUndefined();
  });
});
