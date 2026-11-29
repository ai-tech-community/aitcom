import { HubExtrasFrame } from "@/components/hub-extras/hub-extras-frame";
import { Link } from "@/i18n/navigation";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { getTranslations } from "next-intl/server";
import { ArrowLeftIcon } from "lucide-react";

export default async function AgentDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const dashboard = isOpenCommunitiesEnabled()
    ? (await getTranslations("redesign.shell"))("dashboard")
    : "DASHBOARD";
  return (
    <HubExtrasFrame className="mx-auto max-w-6xl px-6 py-8 sm:px-12">
      <Link
        href="/dashboard"
        data-hub-prose={isOpenCommunitiesEnabled() ? "" : undefined}
        data-hub-touch={isOpenCommunitiesEnabled() ? "" : undefined}
        className="text-muted-foreground hover:text-foreground inline-flex items-center gap-1.5 font-mono text-xs tracking-wider transition-colors"
      >
        <ArrowLeftIcon className="h-3 w-3" />
        {dashboard}
      </Link>
      <div className="mt-6">{children}</div>
    </HubExtrasFrame>
  );
}
