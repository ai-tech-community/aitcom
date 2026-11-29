import { Skeleton } from "@/components/ui/skeleton";

export function SettingsLoading() {
  return (
    <div className="space-y-4" aria-busy="true">
      <Skeleton className="h-7 w-44 max-w-full" />
      <Skeleton className="h-11 w-3/4 max-w-lg" />
      <Skeleton className="h-11 w-full max-w-lg" />
      <Skeleton className="h-11 w-1/2 max-w-lg" />
    </div>
  );
}
