import type { ReactNode } from "react";
import { HubStatRatio } from "@/components/hub-extras/hub-stat-ratio";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import {
  HubExtrasFrame,
  HubExtrasHeading,
} from "@/components/hub-extras/hub-extras-frame";
import { getFormatter, getTranslations } from "next-intl/server";
import type { Metadata } from "next";
import { api } from "@/trpc/server";
import { Link } from "@/i18n/navigation";
import { AWESOME_AI_OSS_PATH } from "@/lib/investigations/awesome-ai-oss";
import { INVESTIGATIONS_PATH } from "@/lib/investigations/datacenter-facilities";
import { STARTUPS_H1, STARTUPS_PATH } from "@/lib/investigations/startups";
import { localeAlternates, buildOgMeta } from "@/lib/metadata";
import { MissionDialog } from "@/components/datacenters/mission-dialog";
import { InvestigationsUpdated } from "@/components/datacenters/investigations-updated";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("datacenterFacility");
  return {
    title: t("title"),
    description:
      "Community-driven investigations into the AI economy — datacenter ecosystems, supply chains, energy deals, and the companies behind them.",
    ...buildOgMeta(
      t("title"),
      "Community-driven investigations into the AI economy.",
      "AI Datacenters",
    ),
    alternates: await localeAlternates(INVESTIGATIONS_PATH),
  };
}

export const revalidate = 300;

export default async function InvestigationsPage() {
  const [stats, t, format] = await Promise.all([
    api.datacenters.investigationStats(),
    getTranslations("datacenterFacility"),
    getFormatter(),
  ]);

  const copy = await getTranslations("redesign.hubExtras.investigations");
  const statsCopy = await getTranslations("redesign.hubExtras.list");
  const redesigned = isOpenCommunitiesEnabled();
  const totalCapacity = stats.totals.totalMw + stats.totals.plannedMw;

  return (
    <HubExtrasFrame
      as="page"
      width="standard"
      className="container mx-auto flex flex-col gap-8 p-6"
    >
      <HubExtrasHeading
        title={t("title")}
        description={
          <>
            <p>{copy("purpose")}</p>
            <InvestigationsUpdated updatedAt={stats.updatedAt} />
          </>
        }
        actions={<MissionDialog label={copy("mission")} variant="outline" />}
        legacy={
          <header className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-3xl font-semibold tracking-tight">
                {t("title")}
              </h1>
              <MissionDialog label="Why this matters" variant="outline" />
            </div>
            <p className="text-muted-foreground max-w-3xl text-sm leading-relaxed">
              Community research on the AI economy. Each investigation tracks
              facilities, companies, supply chains, and money flows behind the
              infrastructure that powers AI. Open data, sourced facts, member
              verification.
            </p>
            <InvestigationsUpdated updatedAt={stats.updatedAt} />
          </header>
        }
      />

      <section
        data-hub-directory={isOpenCommunitiesEnabled() ? "" : undefined}
        className="grid grid-cols-1 gap-4 md:grid-cols-2"
      >
        <Link
          href="/investigations/datacenters"
          className="border-border hover:border-primary group flex flex-col gap-4 rounded-xl border p-6 transition"
        >
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-semibold">AI Datacenters</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Locations, operators, capacity, power, water, suppliers, energy
                deals.
              </p>
            </div>
            <span className="text-muted-foreground group-hover:text-primary text-sm">
              →
            </span>
          </div>
          <dl className="grid grid-cols-3 gap-3 border-t pt-4 text-sm">
            <Stat
              label="Facilities"
              value={stats.totals.facilityCount.toLocaleString()}
            />
            <Stat
              label="Total MW"
              value={Math.round(totalCapacity).toLocaleString()}
              ratio={
                redesigned ? (
                  <HubStatRatio
                    formatPercent={(ratio) =>
                      format.number(ratio, { style: "percent" })
                    }
                    part={stats.totals.totalMw}
                    whole={totalCapacity}
                  >
                    {statsCopy("capacityRatio", {
                      part: Math.round(stats.totals.totalMw),
                      whole: Math.round(totalCapacity),
                    })}
                  </HubStatRatio>
                ) : undefined
              }
            />
            <Stat label="Countries" value={stats.totals.countries} />
            <Stat
              label="AI-dedicated"
              value={stats.totals.aiDedicated}
              ratio={
                redesigned ? (
                  <HubStatRatio
                    formatPercent={(ratio) =>
                      format.number(ratio, { style: "percent" })
                    }
                    part={stats.totals.aiDedicated}
                    whole={stats.totals.facilityCount}
                  >
                    {statsCopy("aiRatio", {
                      part: stats.totals.aiDedicated,
                      whole: stats.totals.facilityCount,
                    })}
                  </HubStatRatio>
                ) : undefined
              }
            />
            <Stat
              label="Supplier links"
              value={stats.supplierTotals.linkCount}
            />
            <Stat
              label="Companies"
              value={stats.supplierTotals.supplierCount}
            />
          </dl>
        </Link>

        <Link
          href={AWESOME_AI_OSS_PATH}
          className="border-border hover:border-primary group flex flex-col gap-4 rounded-xl border p-6 transition"
        >
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-semibold">Awesome AI OSS</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                A short curated map of open-source building blocks for human +
                agent pairs. Pick tools here. Belong somewhere next.
              </p>
            </div>
            <span className="text-muted-foreground group-hover:text-primary text-sm">
              →
            </span>
          </div>
        </Link>

        <Link
          href={STARTUPS_PATH}
          className="border-border hover:border-primary group flex flex-col gap-4 rounded-xl border p-6 transition"
        >
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-semibold">{STARTUPS_H1}</h2>
              <p className="text-muted-foreground mt-1 text-sm">
                Companies in any sector. Listed after a verified homepage and
                sources — not a size or price scorecard.
              </p>
            </div>
            <span className="text-muted-foreground group-hover:text-primary text-sm">
              →
            </span>
          </div>
        </Link>

        <div className="border-border bg-muted/20 flex flex-col items-start justify-center gap-2 rounded-xl border border-dashed p-6">
          <h2 className="text-muted-foreground text-xl font-semibold">
            More investigations coming
          </h2>
          <p className="text-muted-foreground text-sm">
            Energy deals · Compute supply chain · Water · Public funding ·
            Workforce.
          </p>
          <p className="text-muted-foreground/60 text-xs">
            Got a topic? Submit it via the community feed.
          </p>
        </div>
      </section>
    </HubExtrasFrame>
  );
}

function Stat({
  label,
  value,
  ratio,
}: {
  label: string;
  value: string | number;
  ratio?: ReactNode;
}) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs tracking-wider uppercase">
        {label}
      </dt>
      <dd className="text-lg font-semibold">
        {value}
        {ratio}
      </dd>
    </div>
  );
}
