"use client";

import { use } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { authClient } from "@/server/better-auth/client";
import {
  documentAuthUser,
  memberRoleForSlug,
  type HubAuthUser,
  type HubMembershipSeed,
} from "@/server/better-auth/hub-session";
import { FeedPage } from "@/components/communities/feed/feed-page";
import { Activity, UserPlus } from "lucide-react";
import { useSiteShell } from "@/components/site-chrome-gate";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { COMMUNITY_FIRST_POST_ID } from "@/components/communities/create-community-link";
import { CommunityCreatedWelcome } from "@/components/communities/community-created-welcome";
import { showCommunityFirstWeek } from "@/components/communities/community-first-week";

export function CommunityOverviewPageClient({
  params,
  initialUser,
  initialMemberships,
}: {
  params: Promise<{ slug: string }>;
  initialUser: HubAuthUser | null;
  initialMemberships: HubMembershipSeed[];
}) {
  const { slug } = use(params);
  const t = useTranslations("communities.profile");
  const { data: session } = authClient.useSession();
  const user = documentAuthUser(null, initialUser, session?.user);

  const { data: community } = api.communities.getBySlug.useQuery({ slug });

  const { data: myCommunities } = api.communities.getMyCommunities.useQuery(
    undefined,
    { enabled: !!user },
  );

  const memberRole = memberRoleForSlug(
    myCommunities ?? initialMemberships,
    slug,
  );
  const isMember = !!memberRole;
  const inCommunityShell = useSiteShell() === "community";
  const firstWeek =
    !!user && showCommunityFirstWeek(memberRole, community?.createdAt);
  const home = inCommunityShell && community;
  const showLiveness =
    community &&
    !isMember &&
    (community.liveness.activeContributors > 0 ||
      community.liveness.recentThreads > 0);

  const liveness = showLiveness ? (
    <div
      className={
        inCommunityShell
          ? "border-border rounded-lg border p-3"
          : "bg-primary/5 border-primary/20 mb-4 rounded-lg border p-4"
      }
    >
      <div className="text-muted-foreground flex items-center gap-1.5 text-sm">
        <Activity className="size-4 shrink-0" />
        <span>
          {community.liveness.activeContributors > 0 && (
            <>
              <strong className="text-foreground">
                {community.liveness.activeContributors}
              </strong>{" "}
              {t("activeThisWeek", {
                count: community.liveness.activeContributors,
              })}
            </>
          )}
          {community.liveness.activeContributors > 0 &&
            community.liveness.recentThreads > 0 &&
            " · "}
          {community.liveness.recentThreads > 0 && (
            <>
              <strong className="text-foreground">
                {community.liveness.recentThreads}
              </strong>{" "}
              {t("newDiscussions", { count: community.liveness.recentThreads })}
            </>
          )}
        </span>
      </div>
    </div>
  ) : null;

  return (
    <>
      {isMember && !inCommunityShell && !firstWeek && (
        <div className="mb-4 flex justify-end">
          <Button asChild variant="outline">
            <Link href={`/communities/${slug}/referrals`}>
              <UserPlus className="size-4" aria-hidden="true" />
              {t("referrals")}
            </Link>
          </Button>
        </div>
      )}
      {/* Liveness preview — visible to non-members above the feed. Only
          viewers who may read the community get here (an outsider of a
          members-only community sees the layout's members-only state), and
          the server sends the numbers only to them. The join control lives
          in the community rail, who is here in About. */}
      {!home && liveness}

      <FeedPage
        key={slug}
        feedFirst={inCommunityShell && isMember}
        slug={slug}
        memberRole={memberRole}
        user={user}
        feedPostPolicy={community?.feedPostPolicy ?? "all_members"}
        home={
          home
            ? {
                communityName: home.name,
                visitorPreview: home.viewerMembershipStatus !== "active",
                liveness,
              }
            : undefined
        }
        composerTextareaId={firstWeek ? COMMUNITY_FIRST_POST_ID : undefined}
        renderFirstWeek={
          firstWeek && community
            ? (disclosure) => (
                <CommunityCreatedWelcome
                  community={community}
                  disclosure={disclosure}
                  showCover={!inCommunityShell}
                />
              )
            : undefined
        }
      />
    </>
  );
}
