// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { communitySearchRobots } from "./community-discovery";

/** A database whose one read answers `rows`, or fails. */
function dbWith(rows: unknown[] | Error) {
  const where = () =>
    rows instanceof Error ? Promise.reject(rows) : Promise.resolve(rows);
  return {
    select: () => ({ from: () => ({ innerJoin: () => ({ where }) }) }),
  } as never;
}
const NOINDEX = { robots: { index: false } };

afterEach(() => vi.restoreAllMocks());

describe("communitySearchRobots", () => {
  it.each(["needs_first_activity", "needs_established_member"])(
    "keeps a community out of search engines while it %s",
    async (status) => {
      const db = dbWith([{ status, creatorSince: new Date() }]);
      expect(await communitySearchRobots(db, { slug: "belong" })).toEqual(
        NOINDEX,
      );
    },
  );

  it("lets search engines index a community that has started", async () => {
    const db = dbWith([{ status: "started", creatorSince: new Date() }]);
    expect(await communitySearchRobots(db, { id: "c1" })).toEqual({});
  });

  // A deleted community's address still answers 200.
  it("keeps a missing or deleted community out", async () => {
    expect(await communitySearchRobots(dbWith([]), { slug: "gone" })).toEqual(
      NOINDEX,
    );
  });

  it("does not hide a community because its status cannot be read", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => {
      // Expected here; asserted below.
    });
    const db = dbWith(new Error("database is away"));
    expect(await communitySearchRobots(db, { slug: "belong" })).toEqual({});
    expect(logged).toHaveBeenCalledOnce();
  });
});
