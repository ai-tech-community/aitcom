/** Reads whether discovery shows a community, and if not, why. */

import type { Metadata } from "next";
import { and, eq, isNull, ne } from "drizzle-orm";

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

/** A community by its address or its id. */
type CommunityKey = { slug: string } | { id: string };

/** Null when there is no such live community. */
export async function readCommunityDiscovery(
  db: DB,
  key: CommunityKey,
): Promise<CommunityDiscovery | null> {
  const [row] = await db
    .select({
      status: communityDiscoveryStatusSql(),
      creatorSince: user.createdAt,
    })
    .from(communities)
    .innerJoin(user, eq(user.id, communities.createdBy))
    .where(
      and(
        "id" in key
          ? eq(communities.id, key.id)
          : eq(communities.slug, key.slug),
        isNull(communities.deletedAt),
      ),
    );
  if (!row) return null;
  return {
    status: row.status,
    creatorEstablishedAt: new Date(
      row.creatorSince.getTime() + ESTABLISHED_ACCOUNT_DAYS * DAY_MS,
    ),
  };
}

/**
 * The search rule for pages of a community, its events and its magazine:
 * kept out until it has started, or an advert would get what it came for by
 * its link alone. A deleted or missing community is kept out too, because
 * its address still answers 200.
 */
export async function communitySearchRobots(
  db: DB,
  key: CommunityKey,
): Promise<Pick<Metadata, "robots">> {
  try {
    const discovery = await readCommunityDiscovery(db, key);
    if (discovery?.status === "started") return {};
  } catch (error) {
    // Never take a live community out of search over a failed read.
    console.error("[communities] reading the discovery status failed", error);
    return {};
  }
  return { robots: { index: false } };
}

/** Ids of the live communities whose pages the sitemap must leave out. */
export async function unstartedCommunityIds(db: DB): Promise<string[]> {
  const rows = await db
    .select({ id: communities.id })
    .from(communities)
    .where(
      and(
        isNull(communities.deletedAt),
        ne(communityDiscoveryStatusSql(), "started"),
      ),
    );
  return rows.map((row) => row.id);
}
