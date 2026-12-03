import { getSession } from "@/server/better-auth/server";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { loadProfileGate } from "@/server/members/profile-access";
import { db } from "@/server/db";
import { PROFILE_SETTINGS_HREF } from "@/lib/dashboard-routes";

export default async function MyPortfolioPage() {
  const [session, locale] = await Promise.all([getSession(), getLocale()]);
  const userId = session?.user.id;
  if (!userId) return redirect({ href: "/portfolio", locale });
  const profile = await loadProfileGate(db, { userId, viewerId: userId });
  return redirect({
    href: profile
      ? `/portfolio/${encodeURIComponent(userId)}`
      : PROFILE_SETTINGS_HREF,
    locale,
  });
}
