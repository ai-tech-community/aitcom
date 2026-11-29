"use client";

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

  if (!title) {
    return (
      <h1 className="text-2xl font-semibold tracking-tight text-balance sm:text-3xl">
        {greeting}
      </h1>
    );
  }

  return (
    <header className="space-y-1">
      <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
        {title}
      </h1>
      <p className="text-muted-foreground text-sm" dir="auto">
        {greeting}
      </p>
    </header>
  );
}
