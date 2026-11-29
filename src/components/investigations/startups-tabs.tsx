"use client";

import { useHubExtras } from "@/components/hub-extras/hub-extras-frame";
import { RouteTabs } from "@/components/ui/route-tabs";
import { Link } from "@/i18n/navigation";
import {
  STARTUPS_INSIGHTS_PATH,
  STARTUPS_JOBS_PATH,
  STARTUPS_PATH,
} from "@/lib/investigations/startups";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

export type StartupsTab = "directory" | "insights" | "jobs";

export function StartupsTabs({
  active,
  directoryLabel,
  insightsLabel,
  jobsLabel,
  navLabel,
}: {
  active: StartupsTab;
  directoryLabel: string;
  insightsLabel: string;
  jobsLabel?: string;
  navLabel: string;
}) {
  const t = useTranslations("redesign.hubExtras.list");
  if (useHubExtras()) {
    return (
      <RouteTabs
        aria-label={navLabel}
        activeTone="ink"
        tabs={[
          { href: STARTUPS_PATH, label: directoryLabel, match: "exact" },
          { href: STARTUPS_INSIGHTS_PATH, label: insightsLabel },
          ...(jobsLabel
            ? [{ href: STARTUPS_JOBS_PATH, label: t("jobBoard") }]
            : []),
        ]}
      />
    );
  }
  return (
    <nav
      aria-label={navLabel}
      className="bg-secondary text-muted-foreground inline-flex items-center gap-0.5 rounded-md p-0.5 text-sm"
    >
      <TabLink
        href={STARTUPS_PATH}
        active={active === "directory"}
        label={directoryLabel}
      />
      <TabLink
        href={STARTUPS_INSIGHTS_PATH}
        active={active === "insights"}
        label={insightsLabel}
      />
      {jobsLabel ? (
        <TabLink
          href={STARTUPS_JOBS_PATH}
          active={active === "jobs"}
          label={jobsLabel}
        />
      ) : null}
    </nav>
  );
}

function TabLink({
  href,
  active,
  label,
}: {
  href: string;
  active: boolean;
  label: string;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "inline-flex h-7 items-center rounded-[inherit] px-2.5 font-medium whitespace-nowrap transition-colors",
        "focus-visible:ring-ring/50 focus-visible:ring-[3px] focus-visible:outline-none",
        active
          ? "bg-background text-foreground shadow-xs"
          : "hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );
}
