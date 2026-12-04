import "server-only";
import { cache } from "react";
import { and, desc, eq, getTableColumns, gt, sql } from "drizzle-orm";
import { db } from "@/server/db";
import { memberProfiles, portfolioPieces, user } from "@/server/db/schema";
import { publicRosterVisibility } from "./public-roster";
import { getSession } from "@/server/better-auth/server";

export async function readPortfolio({
  ownerId,
  available,
  page,
}: {
  ownerId?: string;
  available?: boolean;
  page: number;
}) {
  const viewerId = (await getSession())?.user.id;
  const pieces = await db
    .select({
      ...getTableColumns(portfolioPieces),
      name: memberProfiles.displayName,
      avatarUrl: user.image,
    })
    .from(portfolioPieces)
    .innerJoin(
      memberProfiles,
      eq(memberProfiles.userId, portfolioPieces.ownerId),
    )
    .innerJoin(user, eq(user.id, portfolioPieces.ownerId))
    .where(
      and(
        ownerId ? eq(portfolioPieces.ownerId, ownerId) : undefined,
        ownerId && viewerId === ownerId ? undefined : publicRosterVisibility(),
        available ? eq(portfolioPieces.available, true) : undefined,
      ),
    )
    .orderBy(
      ...(ownerId ? [desc(portfolioPieces.featured)] : []),
      desc(portfolioPieces.createdAt),
      desc(portfolioPieces.id),
    )
    .limit(13)
    .offset((page - 1) * 12);
  return { pieces: pieces.slice(0, 12), more: pieces.length > 12, viewerId };
}
/**
 * The picture a shared portfolio link shows: the featured piece's first
 * image, or the newest piece's. The caller checks the profile is visible.
 */
export const portfolioPreviewImage = cache(
  async (ownerId: string): Promise<string | null> => {
    const [piece] = await db
      .select({ images: portfolioPieces.images })
      .from(portfolioPieces)
      .where(
        and(
          eq(portfolioPieces.ownerId, ownerId),
          gt(sql`cardinality(${portfolioPieces.images})`, 0),
        ),
      )
      .orderBy(
        desc(portfolioPieces.featured),
        desc(portfolioPieces.createdAt),
        desc(portfolioPieces.id),
      )
      .limit(1);
    return piece?.images[0] ?? null;
  },
);
export type PortfolioPiece = Awaited<
  ReturnType<typeof readPortfolio>
>["pieces"][number];
