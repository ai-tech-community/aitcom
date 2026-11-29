"use client";

import { useTranslations } from "next-intl";

import { usePathname } from "@/i18n/navigation";
import { RouteTabs, type RouteTab } from "@/components/ui/route-tabs";

/**
 * The member dashboard's tabs, in order. Home is an index route whose path
 * prefixes every other tab, so it matches exactly. Onboarding is a route but
 * not a tab: members reach it from the "Get started" card.
 */
export const DASHBOARD_TABS = [
  { href: "/dashboard", labelKey: "home", match: "exact" },
  { href: "/dashboard/communities", labelKey: "communities" },
  { href: "/dashboard/events", labelKey: "events" },
  { href: "/dashboard/payments", labelKey: "payments" },
  { href: "/dashboard/jobs", labelKey: "jobs" },
  { href: "/dashboard/collectors", labelKey: "collectors" },
  { href: "/dashboard/notifications", labelKey: "notifications" },
  { href: "/dashboard/settings", labelKey: "settings" },
] as const satisfies readonly (Omit<RouteTab, "label"> & {
  labelKey: string;
})[];

/** Tab bar for the member dashboard frame, built on the shared RouteTabs. */
export function DashboardTabs({
  accountPages = false,
  activeTone = "primary",
}: { accountPages?: boolean; activeTone?: "ink" | "primary" } = {}) {
  const t = useTranslations("dashboard");
  const pathname = usePathname();
  const account =
    accountPages &&
    (pathname === "/dashboard" || pathname === "/dashboard/settings");
  const hubExtra =
    activeTone === "ink" || (accountPages && pathname === "/dashboard/jobs");
  const tabs: RouteTab[] = DASHBOARD_TABS.map(({ labelKey, ...tab }) => ({
    ...tab,
    label: t(`tabs.${labelKey}`),
  }));
  return (
    <RouteTabs
      aria-label={t("tabsLabel")}
      tabs={tabs}
      activeTone={account || hubExtra ? "ink" : "primary"}
      // Match Hub route tabs on collector and job pages. Other dashboard
      // views keep their wrapped bar so every account destination is visible.
      className={
        hubExtra
          ? "[&_a]:min-h-11"
          : account
            ? "flex-wrap overflow-x-visible [&_a]:min-h-11"
            : "flex-wrap overflow-x-visible"
      }
    />
  );
}
