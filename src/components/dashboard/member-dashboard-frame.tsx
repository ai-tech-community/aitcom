import { HubExtrasFrame } from "@/components/hub-extras/hub-extras-frame";
import { getTranslations } from "next-intl/server";

import { MemberDashboardHeading } from "@/components/dashboard/member-dashboard-heading";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { DashboardTabs } from "@/components/dashboard/dashboard-tabs";

export async function MemberDashboardFrame({
  name,
  children,
  sidePanel,
  contentHeading = false,
}: {
  name: string;
  children: React.ReactNode;
  sidePanel?: React.ReactNode;
  contentHeading?: boolean;
}) {
  const t = await getTranslations("dashboard");
  const hubAligned = isOpenCommunitiesEnabled();
  const redesigned = !!sidePanel && hubAligned;
  const account = redesigned
    ? await getTranslations("redesign.adminSettings.account")
    : null;
  const greeting = t("greeting", { name });

  const content = (
    <>
      {!redesigned && !contentHeading && (
        <h1 className="mb-6 text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
          {greeting}
        </h1>
      )}

      <DashboardTabs
        accountPages={redesigned}
        activeTone={contentHeading ? "ink" : undefined}
      />
      <div
        className={
          sidePanel
            ? "mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]"
            : "mt-8"
        }
      >
        <div className="min-w-0">
          {account && (
            <MemberDashboardHeading
              greeting={greeting}
              overview={account("overview")}
              settings={account("settings")}
            />
          )}
          {children}
        </div>
        {sidePanel}
      </div>
    </>
  );

  return contentHeading ? (
    <HubExtrasFrame width="data">{content}</HubExtrasFrame>
  ) : (
    <div className={hubAligned ? undefined : "px-4 py-8 sm:px-8"}>
      {content}
    </div>
  );
}
