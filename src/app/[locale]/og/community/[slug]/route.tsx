import { and, eq, isNull } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { renderCircleCard } from "@/lib/og/circle-card";
import { CANONICAL_PRODUCTION_ORIGIN } from "@/server/better-auth/base-url";
import { readCommunityThemeId } from "@/server/communities/theme-store";
import { db } from "@/server/db";
import { communities } from "@/server/db/schema";
import { loadShareArtwork } from "@/server/share-artwork";

export async function GET(
  _request: Request,
  context: { params: Promise<{ locale: string; slug: string }> },
) {
  const { locale, slug } = await context.params;
  const community = await db.query.communities.findFirst({
    where: and(eq(communities.slug, slug), isNull(communities.deletedAt)),
    columns: { id: true, name: true, description: true, logoUrl: true },
  });
  if (!community) return new Response(null, { status: 404 });

  const logoUrl = community.logoUrl?.startsWith("/")
    ? new URL(community.logoUrl, CANONICAL_PRODUCTION_ORIGIN).href
    : community.logoUrl;
  const [t, themeId, logo] = await Promise.all([
    getTranslations({ locale, namespace: "communities" }),
    readCommunityThemeId(db, community.id),
    loadShareArtwork(logoUrl, "logo"),
  ]);
  const description = community.description?.trim() ?? "";
  const image = renderCircleCard(
    community.name,
    description.length > 0
      ? description
      : t("detailDescription", { name: community.name }),
    { themeId, logo },
  );
  image.headers.set("Cache-Control", "public, max-age=300, s-maxage=300");
  return image;
}
