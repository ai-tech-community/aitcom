import { DatacenterDashboardFrame } from "@/components/datacenters/datacenter-dashboard-frame";
import {
  getDatacenterStats,
  getInvestigationStats,
} from "@/server/datacenters/dashboard-data";

/** Load the headline data shared by the investigation tabs. */
export default async function DatacenterInvestigationLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [stats, dash] = await Promise.all([
    getDatacenterStats(),
    getInvestigationStats(),
  ]);

  // Top-3 operator concentration globally (operators by total announced + planned MW)
  const operatorMw = dash.topOperators.map((o) => o.mw + o.plannedMw);
  const allOpMw = operatorMw.reduce((s, mw) => s + mw, 0);
  const top3Mw = operatorMw.slice(0, 3).reduce((s, mw) => s + mw, 0);

  return (
    <DatacenterDashboardFrame
      count={stats.totals.count}
      capacityMw={stats.totals.totalMw}
      plannedCapacityMw={stats.totals.plannedMw}
      top3Mw={top3Mw}
      allOpMw={allOpMw}
      supplierLinks={dash.supplierTotals.linkCount}
      supplierCount={dash.supplierTotals.supplierCount}
    >
      {children}
    </DatacenterDashboardFrame>
  );
}
