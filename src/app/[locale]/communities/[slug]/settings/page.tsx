import { redirect } from "next/navigation";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";

export default async function CommunitySettingsPage({
  params,
}: {
  params: Promise<{ slug: string; locale: string }>;
}) {
  if (isOpenCommunitiesEnabled()) return null;
  const { slug, locale } = await params;
  redirect(`/${locale}/communities/${slug}/settings/general`);
}
