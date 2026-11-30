import { eq } from "drizzle-orm";
import type { EmailBrand } from "@/lib/email/layout";
import type { db } from "@/server/db";
import { communities } from "@/server/db/schema";
import { readCommunityThemeId } from "./theme-store";

/** Resolve a sender once per mailing. Optional artwork must never block a receipt. */
export async function getEmailBrand(
  database: typeof db,
  communityId: string | null | undefined,
  knownCommunity?: Pick<
    EmailBrand,
    "name" | "logoUrl" | "bannerUrl" | "bannerAlt" | "description"
  >,
): Promise<EmailBrand | undefined> {
  let themeId: string | undefined;
  let community = knownCommunity;
  try {
    if (communityId && !community)
      community = await database.query.communities.findFirst({
        where: eq(communities.id, communityId),
        columns: {
          name: true,
          logoUrl: true,
          bannerUrl: true,
          bannerAlt: true,
          description: true,
        },
      });
    if (community && communityId)
      themeId = await readCommunityThemeId(database, communityId);
  } catch (error) {
    console.warn(
      "[email] Could not load community branding",
      communityId,
      error,
    );
  }
  if (!community) return undefined;
  const { name, logoUrl, bannerUrl, bannerAlt, description } = community;
  return { name, logoUrl, bannerUrl, bannerAlt, description, themeId };
}
