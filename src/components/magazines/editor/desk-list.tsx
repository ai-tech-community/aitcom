"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useId, type ReactNode } from "react";

import { ErrorState } from "@/components/ui/error-state";
import { SectionLabel } from "@/components/ui/section-label";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export type ListQuery = {
  isLoading: boolean;
  isError: boolean;
  refetch: () => unknown;
};

/** One desk list: its label, then rows, a skeleton, an error or a hint. */
export function DeskList({
  id,
  label,
  lead,
  count,
  className,
  query,
  empty,
  children,
}: {
  id?: string;
  label: string;
  lead?: string;
  count?: number;
  className?: string;
  query: ListQuery;
  /** The teaching line when the list is empty; null when it has rows. */
  empty: string | null;
  children: ReactNode;
}) {
  const t = useTranslations("magazineEditor.desk");
  const labelId = useId();
  const redesign = isOpenCommunitiesEnabled();
  const format = useFormatter();
  return (
    <section
      id={id}
      aria-labelledby={labelId}
      className={cn(
        "flex min-w-0 flex-col gap-3",
        id && "scroll-mt-(--shell-top-offset)",
        className,
      )}
    >
      {redesign ? (
        <header className="flex flex-col gap-1.5 border-b pb-3">
          <div className="flex items-baseline justify-between gap-2">
            <h3 id={labelId} className="text-base font-semibold">
              {label}
            </h3>
            {count !== undefined && (
              <span className="text-muted-foreground font-mono text-xs tabular-nums">
                {format.number(count)}
              </span>
            )}
          </div>
          {lead && <p className="text-muted-foreground text-sm">{lead}</p>}
        </header>
      ) : (
        <SectionLabel as="h3" id={labelId}>
          {label}
        </SectionLabel>
      )}
      {query.isLoading ? (
        <div className="flex flex-col gap-2" aria-hidden="true">
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      ) : query.isError ? (
        <ErrorState
          className="items-start px-0 py-4 text-left"
          title={t("loadFailed")}
          description=""
          retryLabel={t("tryAgain")}
          onRetry={() => void query.refetch()}
        />
      ) : empty !== null ? (
        <p className="text-muted-foreground text-sm">{empty}</p>
      ) : (
        <ul
          className={
            redesign
              ? "flex flex-col divide-y"
              : "flex flex-col divide-y rounded-lg border"
          }
        >
          {children}
        </ul>
      )}
    </section>
  );
}

/** Mono date of the last change to a row. */
export function UpdatedAt({ value }: { value: string }) {
  const format = useFormatter();
  return (
    <time
      dateTime={value}
      className="text-muted-foreground shrink-0 font-mono text-xs"
    >
      {format.dateTime(new Date(value), { day: "numeric", month: "short" })}
    </time>
  );
}
