import type { ComponentPropsWithoutRef } from "react";
import { useTranslations } from "next-intl";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export const communityContentPadding = "px-4 py-4 sm:px-6 lg:px-8 lg:py-6";
export const communityRailPosition =
  "overflow-clip print:hidden lg:sticky lg:top-(--community-header-offset) lg:h-[calc(100dvh-var(--community-header-offset))] lg:self-start";
export const communitySidebarClassName = cn(
  "border-border bg-muted/20 hidden min-w-0 flex-col border-e lg:flex",
  communityRailPosition,
);

export function CommunityFrame({
  compact = false,
  hub = false,
  className,
  ...props
}: ComponentPropsWithoutRef<"div"> & { compact?: boolean; hub?: boolean }) {
  return (
    <div
      {...props}
      data-app-frame=""
      data-community-shell={hub ? undefined : ""}
      data-hub-frame={hub ? "" : undefined}
      className={cn(
        "grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] pb-(--shell-bottom-offset) print:block print:min-h-0 print:pb-0",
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
      <div className="border-border bg-background sticky top-0 z-40 col-span-full flex min-h-(--community-header-offset) items-center border-b px-4 print:static">
        <Skeleton className="h-5 w-44" />
      </div>
      <div
        className={cn(
          "border-border bg-muted/35 hidden border-e lg:block",
          communityRailPosition,
        )}
      />
      <div
        className={cn(
          "border-border bg-muted/20 hidden space-y-3 border-e p-4 lg:block",
          communityRailPosition,
        )}
      >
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
      <div className="border-border bg-background fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 items-center border-t pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
        {[0, 1, 2, 3].map((slot) => (
          <div key={slot} className="flex min-h-14 items-center justify-center">
            <Skeleton className="size-5 rounded-md" />
          </div>
        ))}
      </div>
    </CommunityFrame>
  );
}
