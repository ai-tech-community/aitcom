import { HubExtrasFrame } from "@/components/hub-extras/hub-extras-frame";
import { getTranslations } from "next-intl/server";

import { MemberDashboardHeading } from "@/components/dashboard/member-dashboard-heading";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { DashboardTabs } from "@/components/dashboard/dashboard-tabs";

/**
 * The member dashboard frame, shared by its route groups: greeting (the
 * page's one h1), the tabs, then the group's content. `(member)` puts the
 * side panel beside its tabs; `(member-wide)` (the collector workspace) uses
 * the full width. Full width on the top nav's `px-4 sm:px-8` gutters — a
 * named exception to the default page frame (DESIGN.md "Page frame").
 */
export async function MemberDashboardFrame({
  name,
  children,
  accountPages = false,
  contentHeading = false,
}: {
  name: string;
  children: React.ReactNode;
  accountPages?: boolean;
  contentHeading?: boolean;
}) {
  const t = await getTranslations("dashboard");
  const redesigned = accountPages && isOpenCommunitiesEnabled();
  const account = redesigned
    ? await getTranslations("redesign.adminSettings.account")
    : null;
  const greeting = t("greeting", { name });

  const content = (
    <>
      {account ? (
        <MemberDashboardHeading
          greeting={greeting}
          overview={account("overview")}
          settings={account("settings")}
        />
      ) : contentHeading ? null : (
        <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {greeting}
        </h1>
      )}

      <div className={contentHeading ? undefined : "mt-6"}>
        <DashboardTabs
          accountPages={redesigned}
          activeTone={contentHeading ? "ink" : undefined}
        />
      </div>

      <div className="mt-8">{children}</div>
    </>
  );

  return contentHeading ? (
    <HubExtrasFrame width="data">{content}</HubExtrasFrame>
  ) : (
    <div className="px-4 py-8 sm:px-8">{content}</div>
  );
}
