import { getLocale } from "next-intl/server";
import { permanentRedirect } from "@/i18n/navigation";

export default async function ExploreWorkAlias({
  searchParams,
}: {
  searchParams: Promise<{ hire?: string; page?: string }>;
}) {
  const [locale, { hire, page }] = await Promise.all([
    getLocale(),
    searchParams,
  ]);
  return permanentRedirect({
    locale,
    href: {
      pathname: "/portfolio",
      query: { ...(hire && { hire }), ...(page && { page }) },
    },
  });
}
