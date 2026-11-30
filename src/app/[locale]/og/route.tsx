import { renderCircleCard } from "@/lib/og/circle-card";
import type { NextRequest } from "next/server";

import { ogImageCopy } from "@/lib/site-metadata";

export const runtime = "edge";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ locale: string }> },
) {
  const { locale } = await context.params;
  const { searchParams } = request.nextUrl;
  const { title, subtitle } = ogImageCopy(
    locale,
    searchParams.get("title"),
    searchParams.get("subtitle"),
  );

  return renderCircleCard(title, subtitle);
}
