"use client";

import { use } from "react";
import { api } from "@/trpc/react";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { SettingsLoading } from "@/components/communities/settings/settings-loading";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/error-state";
import { MembersSettings } from "@/components/communities/settings/members-settings";

export default function MembersSettingsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);

  const {
    data: community,
    isLoading: communityLoading,
    isError: communityError,
    refetch: refetchCommunity,
  } = api.communities.getBySlug.useQuery({ slug });

  const { data: myCommunities, isLoading: roleLoading } =
    api.communities.getMyCommunities.useQuery();

  if (communityLoading || roleLoading) {
    if (isOpenCommunitiesEnabled()) return <SettingsLoading />;
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (communityError) return <ErrorState onRetry={refetchCommunity} />;
  if (!community) return null;

  const myMembership = myCommunities?.find((c) => c.slug === slug);

  return (
    <MembersSettings
      slug={slug}
      joinPolicy={community.joinPolicy}
      myRole={myMembership?.role ?? "member"}
    />
  );
}
