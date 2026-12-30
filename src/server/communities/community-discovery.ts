/** Reads whether discovery shows a community, and if not, why. */

import { and, eq, isNull } from "drizzle-orm";

import type { db as _db } from "@/server/db";
import { communities, user } from "@/server/db/schema";

import {
  communityDiscoveryStatusSql,
  ESTABLISHED_ACCOUNT_DAYS,
  type CommunityDiscoveryStatus,
} from "./community-started";

type DB = typeof _db;

const DAY_MS = 24 * 60 * 60 * 1000;

export type CommunityDiscovery = {
  status: CommunityDiscoveryStatus;
  /**
   * When the creator's account is old enough to count, past or future. It
   * gives away the day they signed up, so show it to managers only.
   */
  creatorEstablishedAt: Date;
};

/** Null when there is no live community at this address. */
export async function readCommunityDiscovery(
  db: DB,
  slug: string,
): Promise<CommunityDiscovery | null> {
  const [row] = await db
    .select({
      status: communityDiscoveryStatusSql(),
      creatorSince: user.createdAt,
    })
    .from(communities)
    .innerJoin(user, eq(user.id, communities.createdBy))
    .where(and(eq(communities.slug, slug), isNull(communities.deletedAt)));
  if (!row) return null;
  return {
    status: row.status,
    creatorEstablishedAt: new Date(
      row.creatorSince.getTime() + ESTABLISHED_ACCOUNT_DAYS * DAY_MS,
    ),
  };
}
