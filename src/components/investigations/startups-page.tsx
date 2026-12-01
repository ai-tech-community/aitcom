import { useTranslations } from "next-intl";
import {
  HubExtrasFrame,
  HubExtrasHeading,
  HubExtrasVerification,
} from "@/components/hub-extras/hub-extras-frame";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { StartupsSubmitLink } from "@/components/investigations/startups-submit-link";
import { resolveLocale } from "@/i18n/messages";
import { PromoteJoinCta } from "@/components/join/promote-join-cta";
import { JsonLd } from "@/components/json-ld";
import { SectionLabel } from "@/components/ui/section-label";
import { StartupsDirectory } from "@/components/investigations/startups-directory";
import {
  StartupsInsights,
  type StartupsInsightsKey,
} from "@/components/investigations/startups-insights";
import { StartupsTabs } from "@/components/investigations/startups-tabs";
import type { StartupDirectoryListing } from "@/lib/investigations/startup-directory-page";
import {
  STARTUPS_JOIN_HREF,
  applyStartupDirectoryQuery,
  paginateStartupCards,
  parseStartupDirectoryQuery,
  startupDirectoryHasFilters,
  startupsDirectoryJsonLd,
  type StartupDirectoryQuery,
  type StartupLocale,
  type StartupPublicCard,
} from "@/lib/investigations/startups";
import {
  buildStartupInsights,
  type StartupsInsightsStats,
} from "@/lib/investigations/startups-insights";

export type StartupsKey =
  | StartupsInsightsKey
  | "kicker"
  | "title"
  | "lead"
  | "insightsTitle"
  | "insightsLead"
  | "joinCta"
  | "hubCta"
  | "howWeList"
  | "tabDirectory"
  | "tabInsights"
  | "tabJobs"
  | "tabNav"
  | "lead2"
  | "insightsLead2";

export function StartupsPage({
  locale,
  t,
  companies = [],
  listing,
  isModerator = false,
  query = { q: "", category: "all", sort: "newest", page: 1 },
  tab = "directory",
  insights,
  promoteJoin = true,
}: {
  locale: string;
  t: (key: StartupsKey, values?: Record<string, string | number>) => string;
  companies?: StartupPublicCard[];
  /** Server page. When set, the directory does not receive the full catalog. */
  listing?: StartupDirectoryListing;
  isModerator?: boolean;
  query?: StartupDirectoryQuery;
  tab?: "directory" | "insights";
  insights?: StartupsInsightsStats;
  promoteJoin?: boolean;
}) {
  const nav = useTranslations("nav");
  const copyLocale: StartupLocale = resolveLocale(locale);
  const isInsights = tab === "insights";
  const insightStats =
    insights ??
    (isInsights ? buildStartupInsights(companies, copyLocale) : undefined);
  const directoryQuery = parseStartupDirectoryQuery(query);
  const directoryPage = isInsights
    ? null
    : listing
      ? {
          items: listing.items,
          page: listing.page,
          totalPages: listing.totalPages,
          total: listing.total,
          pageSize: listing.pageSize,
        }
      : paginateStartupCards(
          applyStartupDirectoryQuery(companies, directoryQuery, copyLocale),
          directoryQuery.page,
        );

  return (
    <HubExtrasFrame
      as="page"
      width="data"
      className="mx-auto max-w-6xl px-6 py-16 sm:px-12"
    >
      {directoryPage &&
      directoryPage.items.length > 0 &&
      !startupDirectoryHasFilters(directoryQuery) ? (
        <JsonLd data={startupsDirectoryJsonLd(directoryPage.items)} />
      ) : null}

      <HubExtrasHeading
        title={isInsights ? t("insightsTitle") : nav("startups")}
        description={
          <>
            <p>{isInsights ? t("insightsLead") : t("lead")}</p>
            <HubExtrasVerification kind={isInsights ? "insights" : "startups"}>
              {t("howWeList")}
            </HubExtrasVerification>
          </>
        }
        actions={!isInsights ? <StartupsSubmitLink /> : null}
        legacy={
          <>
            <SectionLabel as="div">{t("kicker")}</SectionLabel>
            <div className="mt-6 flex max-w-2xl flex-col gap-2">
              <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
                {isInsights ? t("insightsTitle") : t("title")}
              </h1>
              <p className="text-muted-foreground text-base leading-relaxed">
                {isInsights ? t("insightsLead") : t("lead")}
              </p>
              <p className="text-muted-foreground text-base leading-relaxed">
                {isInsights ? t("insightsLead2") : t("lead2")}
              </p>
            </div>
          </>
        }
      />

      <div
        data-hub-controls={isOpenCommunitiesEnabled() ? "" : undefined}
        data-hub-subnav={isOpenCommunitiesEnabled() ? "" : undefined}
        className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <StartupsTabs
          active={isInsights ? "insights" : "directory"}
          directoryLabel={t("tabDirectory")}
          insightsLabel={t("tabInsights")}
          jobsLabel={t("tabJobs")}
          navLabel={t("tabNav")}
        />
        {(!isOpenCommunitiesEnabled() || promoteJoin) && (
          <PromoteJoinCta
            promoteJoin={promoteJoin}
            quiet={isOpenCommunitiesEnabled()}
            guestHref={STARTUPS_JOIN_HREF}
            guestLabel={t("joinCta")}
            hubLabel={t("hubCta")}
            variant={isInsights ? "default" : "outline"}
          />
        )}
      </div>

      <section
        data-hub-results={isOpenCommunitiesEnabled() ? "" : undefined}
        className="mt-10"
      >
        {isInsights ? (
          <StartupsInsights stats={insightStats!} locale={copyLocale} t={t} />
        ) : (
          <StartupsDirectory
            companies={listing ? [] : companies}
            listing={listing}
            isModerator={isModerator}
            locale={copyLocale}
            initialQuery={query}
          />
        )}
      </section>

      <p
        data-hub-legacy={isOpenCommunitiesEnabled() ? "" : undefined}
        className="text-muted-foreground mt-16 text-sm leading-relaxed"
      >
        {t("howWeList")}
      </p>
    </HubExtrasFrame>
  );
}
