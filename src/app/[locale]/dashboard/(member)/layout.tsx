import { getTranslations } from "next-intl/server";

import { requireDashboardSession } from "@/server/dashboard/require-dashboard-session";
import { MemberDashboardFrame } from "@/components/dashboard/member-dashboard-frame";
import { DashboardSidePanel } from "@/components/dashboard/side-panel/dashboard-side-panel";

/**
 * The member dashboard tabs with the side panel: the shared frame, then the
 * tab's own content beside the panel. Pages render only their main column,
 * so no tab can drift from the frame. Collector pages use `(member-wide)`.
 */
export default async function MemberDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, t] = await Promise.all([
    requireDashboardSession(),
    getTranslations("dashboard"),
  ]);
  const user = session.user;
  const name = user.name || user.email;

  return (
    <MemberDashboardFrame
      name={name}
      sidePanel={
        <aside
          aria-label={t("sidePanelLabel")}
          className="lg:sticky lg:top-24 lg:max-h-[calc(100dvh-7rem)] lg:self-start lg:overflow-y-auto lg:overscroll-contain lg:[scrollbar-width:thin]"
        >
          <DashboardSidePanel fallbackName={name} />
        </aside>
      }
    >
      {children}
    </MemberDashboardFrame>
  );
}
