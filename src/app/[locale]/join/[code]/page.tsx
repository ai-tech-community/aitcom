import { redirect } from "next/navigation";
import { inviteAttributionSearch } from "@/lib/referral-invites";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";

export default async function JoinByInviteRedirect({
  params,
  searchParams,
}: {
  params: Promise<{ code: string; locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { code, locale } = await params;
  if (isOpenCommunitiesEnabled()) {
    const attribution = inviteAttributionSearch(await searchParams);
    redirect(`/${locale}/invite/${encodeURIComponent(code)}${attribution}`);
  }
  redirect(`/invite/${code}`);
}
