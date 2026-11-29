import { HubStatRatio } from "@/components/hub-extras/hub-stat-ratio";
import {
  HubExtrasFrame,
  HubExtrasHeading,
} from "@/components/hub-extras/hub-extras-frame";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { ArrowLeft } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { AddFacilityAction } from "@/components/datacenters/add-facility-action";
import { MissionDialog } from "@/components/datacenters/mission-dialog";
import { RouteTabs } from "@/components/ui/route-tabs";
import {
  DATACENTER_TABS,
  datacenterTabPath,
} from "@/lib/investigations/datacenter-investigation-routes";
import {
  getDatacenterStats,
  getInvestigationStats,
} from "@/server/datacenters/dashboard-data";

/**
 * Shell shared by every tab of the AI Datacenters investigation: title, the
 * headline numbers, and the tab bar. Each tab is its own route in this group.
 */
export default async function DatacenterInvestigationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const redesigned = isOpenCommunitiesEnabled();
  const [t, format, stats, dash, copy, ratios] = await Promise.all([
    getTranslations("datacenterInvestigation"),
    getFormatter(),
    getDatacenterStats(),
    getInvestigationStats(),
    getTranslations("redesign.hubExtras.facilities"),
    getTranslations("redesign.hubExtras.list"),
  ]);

  // Top-3 operator concentration globally (operators by total announced + planned MW)
  const operatorMw = dash.topOperators.map((o) => o.mw + o.plannedMw);
  const allOpMw = operatorMw.reduce((s, mw) => s + mw, 0);
  const top3Mw = operatorMw.slice(0, 3).reduce((s, mw) => s + mw, 0);
  const top3Pct = allOpMw > 0 ? top3Mw / allOpMw : 0;

  const totalCapacity = stats.totals.totalMw + stats.totals.plannedMw;
  const totalCapacityMw = Math.round(totalCapacity);
  const plannedMw = Math.round(stats.totals.plannedMw);

  const headline = [
    {
      label: t("stats.facilities"),
      value: format.number(stats.totals.count),
    },
    {
      label: t("stats.capacity"),
      value: t("stats.mw", { mw: format.number(totalCapacityMw) }),
      sub:
        !redesigned || plannedMw > 0
          ? t("stats.planned", { mw: format.number(plannedMw) })
          : undefined,
      bar:
        redesigned && totalCapacity > 0 ? (
          <HubStatRatio part={stats.totals.totalMw} whole={totalCapacity}>
            {ratios("capacityRatio", {
              part: Math.round(stats.totals.totalMw),
              whole: totalCapacityMw,
            })}
          </HubStatRatio>
        ) : null,
    },
    {
      label: t("stats.top3Share"),
      value: format.number(top3Pct, { style: "percent" }),
      sub: t("stats.top3Sub"),
      bar:
        redesigned && allOpMw > 0 ? (
          <HubStatRatio part={top3Mw} whole={allOpMw}>
            {ratios("operatorRatio", {
              part: Math.round(top3Mw),
              whole: Math.round(allOpMw),
            })}
          </HubStatRatio>
        ) : null,
    },
    {
      label: t("stats.supplierLinks"),
      value: format.number(dash.supplierTotals.linkCount),
      sub: redesigned
        ? copy("companies", { count: dash.supplierTotals.supplierCount })
        : t("stats.companies", {
            count: format.number(dash.supplierTotals.supplierCount),
          }),
    },
  ];

  return (
    <HubExtrasFrame
      as="page"
      width="data"
      className={cn(
        "container mx-auto flex flex-col p-6",
        !redesigned && "gap-6",
      )}
    >
      {!redesigned && (
        <nav className="text-xs">
          <Link
            href="/investigations"
            className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1 hover:underline"
          >
            <ArrowLeft aria-hidden className="size-3.5" />
            {t("backLink")}
          </Link>
        </nav>
      )}

      <HubExtrasHeading
        title={t("title")}
        description={t("lead")}
        actions={
          <>
            <MissionDialog />
            <AddFacilityAction />
          </>
        }
        legacy={
          <header className="flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <h1 className="text-3xl font-semibold tracking-tight text-balance">
                {t("title")}
              </h1>
              <MissionDialog />
            </div>
            <p className="text-muted-foreground max-w-2xl text-sm leading-relaxed">
              {t("lead")}
            </p>
          </header>
        }
      />

      <dl
        aria-label={t("stats.label")}
        className="border-border bg-border grid grid-cols-2 gap-px overflow-hidden rounded-xl border md:grid-cols-4"
      >
        {headline.map((s) => (
          <div key={s.label} className="bg-background flex flex-col p-4">
            <dt className="text-muted-foreground text-sm">{s.label}</dt>
            <dd className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums">
              {s.value}
            </dd>
            {s.sub && (
              <dd className="text-muted-foreground mt-0.5 text-xs">{s.sub}</dd>
            )}
            {s.bar ? <dd>{s.bar}</dd> : null}
          </div>
        ))}
      </dl>

      <div className={cn("flex flex-col", redesigned && "mt-6")}>
        <RouteTabs
          aria-label={t("tabsLabel")}
          activeTone={redesigned ? "ink" : "primary"}
          tabs={DATACENTER_TABS.map((tab) => ({
            href: datacenterTabPath(tab.segment),
            label: t(`tabs.${tab.key}`),
            match: tab.segment ? "prefix" : "exact",
          }))}
        />
        <div className="pt-6">{children}</div>
      </div>
    </HubExtrasFrame>
  );
}
