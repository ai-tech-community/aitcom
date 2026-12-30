import type { Metadata } from "next";

import { loadHubAuthSeed } from "@/server/better-auth/hub-session-server";
import { api, HydrateClient } from "@/trpc/server";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { readCommunityDiscovery } from "@/server/communities/community-discovery";
import { db } from "@/server/db";

import { CommunityLayoutClient } from "./_community-layout-client";

export const dynamic = "force-dynamic";

/**
 * Keeps a community's pages out of search engines until it has started, or
 * an advert would get what it came for by its link alone. Inner pages
 * inherit this unless they set their own `robots`. A deleted or missing
 * community is kept out too: its address still answers 200.
 */
export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; locale: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const discovery = await readCommunityDiscovery(db, slug);
    if (discovery?.status === "started") return {};
  } catch (error) {
    // Never take a live community out of search over a failed read.
    console.error("[communities] reading the discovery status failed", error);
    return {};
  }
  return { robots: { index: false } };
}

export default async function CommunityLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { slug } = await params;
  // The frame's first paint must already hold the community, so it never
  // opens on a spinner. Awaited, not fired and forgotten: HydrateClient
  // sends the query cache as it is when it renders, and a prefetch still
  // running then reaches the client as pending. A missing community fails
  // here quietly (prefetch never throws) and is not sent; the client then
  // fetches it and takes the notFound() path itself. A global
  // `queries.retry` in createQueryClient would retry that NOT_FOUND here
  // and hold the 404 back on the server.
  const redesigned = isOpenCommunitiesEnabled();
  const authSeed = loadHubAuthSeed();
  const [{ initialUser, initialMemberships }] = await Promise.all([
    authSeed,
    api.communities.getBySlug.prefetch({ slug }),
    redesigned ? api.spaces.list.prefetch({ slug }) : undefined,
    redesigned
      ? authSeed.then(({ initialUser }) =>
          initialUser ? api.spaces.listRooms.prefetch({ slug }) : undefined,
        )
      : undefined,
  ]);
  return (
    <HydrateClient>
      <CommunityLayoutClient
        params={params}
        initialUser={initialUser}
        initialMemberships={initialMemberships}
      >
        {children}
      </CommunityLayoutClient>
    </HydrateClient>
  );
}
