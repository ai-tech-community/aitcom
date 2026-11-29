"use client";

import { HubPageHeader } from "@/components/shells/hub-page-header";
import { usePathname } from "@/i18n/navigation";

export function MemberDashboardHeading({
  greeting,
  overview,
  settings,
}: {
  greeting: string;
  overview: string;
  settings: string;
}) {
  const pathname = usePathname();
  const title =
    pathname === "/dashboard"
      ? overview
      : pathname === "/dashboard/settings"
        ? settings
        : undefined;

  return (
    <HubPageHeader
      title={title ?? greeting}
      description={title ? <span dir="auto">{greeting}</span> : undefined}
      className="mb-0"
    />
  );
}
