"use client";

import { HubStatRatio } from "@/components/hub-extras/hub-stat-ratio";
import {
  HubExtrasFrame,
  HubExtrasHeading,
  useHubExtras,
} from "@/components/hub-extras/hub-extras-frame";
import { ArrowLeft } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { MissionDialog } from "@/components/datacenters/mission-dialog";
import { RouteTabs } from "@/components/ui/route-tabs";
import {
  DATACENTER_TABS,
  datacenterTabPath,
} from "@/lib/investigations/datacenter-investigation-routes";

/** Presentation shared by the four tabs, using the Hub shell's UI variant. */
export function DatacenterDashboardFrame({
  children,
  count,
  capacityMw,
  plannedCapacityMw,
  top3Mw,
  allOpMw,
  supplierLinks,
  supplierCount,
}: {
  children: React.ReactNode;
  count: number;
  capacityMw: number;
  plannedCapacityMw: number;
  top3Mw: number;
  allOpMw: number;
  supplierLinks: number;
  supplierCount: number;
}) {
  const redesigned = useHubExtras();
  const t = useTranslations("datacenterInvestigation");
  const format = useFormatter();
  const copy = useTranslations("redesign.hubExtras.facilities");
  const ratios = useTranslations("redesign.hubExtras.list");
  const top3Pct = allOpMw > 0 ? top3Mw / allOpMw : 0;

  const totalCapacity = capacityMw + plannedCapacityMw;
  const totalCapacityMw = Math.round(totalCapacity);
  const plannedMw = Math.round(plannedCapacityMw);

  const headline = [
    {
      label: t("stats.facilities"),
      value: format.number(count),
    },
    {
      label: t("stats.capacity"),
      value: t("stats.mw", { mw: format.number(totalCapacityMw) }),
      sub:
        !redesigned || plannedMw !== 0
          ? t("stats.planned", { mw: format.number(plannedMw) })
          : undefined,
      bar:
        redesigned && totalCapacity > 0 ? (
          <HubStatRatio part={capacityMw} whole={totalCapacity}>
            {ratios("capacityRatio", {
              part: Math.round(capacityMw),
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
      value: format.number(supplierLinks),
      sub: redesigned
        ? copy("companies", { count: supplierCount })
        : t("stats.companies", {
            count: format.number(supplierCount),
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
        actions={<MissionDialog />}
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
