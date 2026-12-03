import { resolveLocale } from "@/i18n/messages";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

import { StartupsPage } from "@/components/investigations/startups-page";
import {
  STARTUPS_INSIGHTS_PATH,
  STARTUPS_PATH,
  buildStartupDirectoryPath,
  parseStartupDirectoryQuery,
  startupDirectoryCanonicalPath,
  startupDirectoryFilteredRobots,
  startupDirectoryHasFilters,
  startupsPublicRobots,
} from "@/lib/investigations/startups";
import { isStartupInsightsTab } from "@/lib/investigations/startups-insights";
import { redirect } from "@/i18n/navigation";
import {
  absoluteLocaleUrl,
  localeAlternates,
  buildOgMeta,
} from "@/lib/metadata";
import { userIsHubOperator } from "@/server/awesome-ai-oss/operator";
import {
  shouldPromoteJoin,
  toHubAuthUser,
} from "@/server/better-auth/hub-session";
import { getSession } from "@/server/better-auth/server";
import { queryStartupDirectory } from "@/server/startups/queries";

export const dynamic = "force-dynamic";

interface PageProps {
  searchParams: Promise<{
    q?: string;
    category?: string;
    region?: string;
    stage?: string;
    status?: string;
    exit?: string;
    hiring?: string;
    ai?: string;
    industry?: string;
    sort?: string;
    page?: string;
    view?: string;
    tab?: string;
  }>;
}

export async function generateMetadata({
  searchParams,
}: PageProps): Promise<Metadata> {
  const locale = await getLocale();
  const t = await getTranslations("investigationsStartups");
  const raw = await searchParams;
  const publicRobots = startupsPublicRobots();
  if (isStartupInsightsTab(raw.tab)) {
    return {
      title: t("title"),
      robots: publicRobots,
      alternates: await localeAlternates(STARTUPS_INSIGHTS_PATH),
    };
  }
  const query = parseStartupDirectoryQuery(raw);
  const listing = await queryStartupDirectory({
    query,
    locale: resolveLocale(locale),
    scope: "page",
  });
  const canonicalPath = startupDirectoryCanonicalPath({
    ...query,
    page: listing.page,
  });
  const robots = startupDirectoryHasFilters(query)
    ? startupDirectoryFilteredRobots()
    : publicRobots;

  const paginationLinks =
    !startupDirectoryHasFilters(query) && listing.totalPages > 1
      ? {
          pagination: {
            ...(listing.page > 1
              ? {
                  previous: absoluteLocaleUrl(
                    locale,
                    buildStartupDirectoryPath({
                      ...query,
                      page: listing.page - 1,
                    }),
                  ),
                }
              : {}),
            ...(listing.page < listing.totalPages
              ? {
                  next: absoluteLocaleUrl(
                    locale,
                    buildStartupDirectoryPath({
                      ...query,
                      page: listing.page + 1,
                    }),
                  ),
                }
              : {}),
          },
        }
      : {};

  const title = t("documentTitle");
  const description = t("metaDescription");
  return {
    title: { absolute: title },
    description,
    robots,
    ...buildOgMeta(title, description, t("metaKicker")),
    alternates: await localeAlternates(
      canonicalPath.startsWith(STARTUPS_PATH) ? canonicalPath : STARTUPS_PATH,
    ),
    ...paginationLinks,
  };
}

export default async function StartupsInvestigationPage({
  searchParams,
}: PageProps) {
  const locale = await getLocale();
  const raw = await searchParams;
  if (isStartupInsightsTab(raw.tab)) {
    redirect({ href: STARTUPS_INSIGHTS_PATH, locale });
  }

  const t = await getTranslations("investigationsStartups");
  const session = await getSession();
  const query = parseStartupDirectoryQuery(raw);
  const isModerator = session?.user
    ? await userIsHubOperator(session.user.id)
    : false;
  const listing = await queryStartupDirectory({
    query,
    locale: resolveLocale(locale),
    includePending: isModerator,
    scope: "page",
  });

  return (
    <StartupsPage
      locale={locale}
      t={t}
      listing={listing}
      isModerator={isModerator}
      query={query}
      promoteJoin={shouldPromoteJoin(toHubAuthUser(session?.user))}
    />
  );
}
