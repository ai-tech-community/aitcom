// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  createPrivateCommunityFixture,
  isLocalDbConfigured,
  type PrivateCommunityFixture,
} from "@/test/private-community-fixture";

const RUN_DB = isLocalDbConfigured();

/**
 * The rules settings form sends each section's content as text; the
 * `community-rules` content field is Lexical richText. Saving must go
 * through Payload's own validation, and the form must read the text back.
 */
describe.skipIf(!RUN_DB)(
  "community rules save [DB integration]",
  { timeout: 60_000 },
  () => {
    type Mods = {
      db: typeof import("@/server/db").db;
      schema: typeof import("@/server/db/schema");
      createCaller: typeof import("@/server/api/root").createCaller;
      payload: Awaited<
        ReturnType<typeof import("@/server/payload").getPayloadClient>
      >;
    };
    let m: Mods;
    let f: PrivateCommunityFixture;

    beforeAll(async () => {
      const [{ db }, schema, { createCaller }, { getPayloadClient }] =
        await Promise.all([
          import("@/server/db"),
          import("@/server/db/schema"),
          import("@/server/api/root"),
          import("@/server/payload"),
        ]);
      m = { db, schema, createCaller, payload: await getPayloadClient() };
      f = await createPrivateCommunityFixture(m);
    }, 120_000);

    afterAll(async () => {
      if (!m) return;
      await m.payload.delete({
        collection: "community-rules",
        where: { communityId: { equals: f.open.id } },
      });
      await f.cleanup();
    }, 60_000);

    function callerAs(userId: string) {
      return m.createCaller({
        db: m.db,
        headers: new Headers(),
        session: { user: { id: userId, name: "Tester" }, session: {} } as never,
      });
    }

    it("publishes text sections and reads them back as text", async () => {
      const owner = callerAs(f.users.owner);
      const sections = [
        {
          title: "Be kind",
          slug: "be-kind",
          icon: "flag" as const,
          content: "Treat every member with **respect**.",
        },
        {
          title: "No spam",
          slug: "no-spam",
          icon: "flag" as const,
          content: "- No ads\n- No self-promotion",
        },
      ];

      const created = await owner.forum.upsertRules({
        communitySlug: f.open.slug,
        sections,
      });
      expect(created.version).toBe(1);

      const updated = await owner.forum.upsertRules({
        communitySlug: f.open.slug,
        sections: [{ ...sections[0]!, content: "Be kind, always." }],
      });
      expect(updated.version).toBe(2);

      const { rules } = await owner.forum.getRules({
        communitySlug: f.open.slug,
      });
      expect(rules?.sections).toEqual([
        expect.objectContaining({
          title: "Be kind",
          content: expect.objectContaining({
            root: expect.objectContaining({ type: "root" }),
          }),
          contentText: "Be kind, always.",
        }),
      ]);
    });

    it("rejects an empty section body before it reaches Payload", async () => {
      await expect(
        callerAs(f.users.owner).forum.upsertRules({
          communitySlug: f.open.slug,
          sections: [{ title: "Empty", slug: "empty", content: "   " }],
        }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });
  },
);
