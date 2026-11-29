import { redirect } from "next/navigation";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { getSession } from "@/server/better-auth/server";
import { ReferralPanel } from "@/components/communities/referral/referral-panel";
import { ReferralLeaderboard } from "@/components/communities/referral/referral-leaderboard";

export default async function CommunityReferralsPage({
  params,
}: {
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { slug, locale } = await params;
  const session = await getSession();
  if (!session?.user)
    redirect(
      `/${locale}/auth/signin?redirect=${encodeURIComponent(`/${locale}/communities/${slug}/referrals`)}`,
    );
  const redesign = isOpenCommunitiesEnabled();
  return (
    <div
      className={
        redesign
          ? "max-w-community mx-auto w-full min-w-0 space-y-10"
          : "space-y-10"
      }
    >
      <ReferralPanel slug={slug} />
      {!redesign && <ReferralLeaderboard />}
    </div>
  );
}
