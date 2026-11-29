import type { ComponentPropsWithoutRef } from "react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const communityContentPadding = "px-4 py-4 sm:px-6 lg:px-8 lg:py-6";

export function CommunityFrame({
  compact = false,
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { compact?: boolean }) {
  return (
    <div
      {...props}
      data-community-shell=""
      className={cn(
        "grid h-dvh grid-cols-1 grid-rows-[auto_minmax(0,1fr)_auto] overflow-clip",
        compact
          ? "lg:grid-cols-[var(--community-rail-width)_14rem_minmax(0,1fr)]"
          : "lg:grid-cols-[var(--community-rail-width)_16.5rem_minmax(0,1fr)]",
        className,
      )}
    />
  );
}

export function CommunityFrameSkeleton({
  compact,
  showCover,
}: {
  compact: boolean;
  showCover: boolean;
}) {
  const t = useTranslations("common");
  return (
    <CommunityFrame compact={compact} role="status" aria-label={t("loading")}>
      <div className="border-border col-span-full flex min-h-[calc(3rem+1px)] items-center border-b px-4">
        <Skeleton className="h-5 w-44" />
      </div>
      <div className="border-border bg-muted/35 hidden border-e lg:block" />
      <div className="border-border bg-muted/20 hidden space-y-3 border-e p-4 lg:block">
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-8 w-3/4" />
        <Skeleton className="h-8 w-4/5" />
      </div>
      <div className={cn("min-h-0 min-w-0 space-y-5", communityContentPadding)}>
        {showCover ? (
          <Skeleton className="h-32 w-full sm:h-40 lg:h-44" />
        ) : null}
        <Skeleton className="h-40 max-w-2xl" />
      </div>
      <div className="border-border grid grid-cols-4 items-center border-t pb-[env(safe-area-inset-bottom)] lg:hidden">
        {[0, 1, 2, 3].map((slot) => (
          <div key={slot} className="flex min-h-14 items-center justify-center">
            <Skeleton className="size-5 rounded-md" />
          </div>
        ))}
      </div>
    </CommunityFrame>
  );
}
