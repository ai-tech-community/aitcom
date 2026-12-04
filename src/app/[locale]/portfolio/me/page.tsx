import { getSession } from "@/server/better-auth/server";
import { getLocale } from "next-intl/server";
import { getPathname, redirect } from "@/i18n/navigation";
import { loadProfileGate } from "@/server/members/profile-access";
import { db } from "@/server/db";
import { MY_PORTFOLIO_HREF, portfolioHref } from "@/lib/portfolio-routes";
import { PROFILE_SETTINGS_HREF } from "@/lib/dashboard-routes";

export default async function MyPortfolioPage() {
  const [session, locale] = await Promise.all([getSession(), getLocale()]);
  const userId = session?.user.id;
  if (!userId) {
    const target = getPathname({ locale, href: MY_PORTFOLIO_HREF });
    return redirect({
      href: `/auth/signin?redirect=${encodeURIComponent(target)}`,
      locale,
    });
  }
  const profile = await loadProfileGate(db, { userId, viewerId: userId });
  return redirect({
    href: profile ? portfolioHref(userId) : PROFILE_SETTINGS_HREF,
    locale,
  });
}
