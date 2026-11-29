import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function HubPageHeader({
  title,
  description,
  actions,
  level = 1,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  level?: 1 | 2;
  className?: string;
}) {
  const Heading = level === 2 ? "h2" : "h1";
  return (
    <header
      data-hub-page-header=""
      className={cn(
        "border-border mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-4 border-b pb-5",
        className,
      )}
    >
      <div className="min-w-0 grow basis-96">
        <Heading data-hub-page-title="" className="hub-page-title">
          {title}
        </Heading>
        {description ? (
          <div className="text-muted-foreground mt-2 max-w-[64ch] space-y-1.5 text-sm leading-relaxed text-pretty sm:text-base">
            {description}
          </div>
        ) : null}
      </div>
      {actions ? (
        <div
          data-hub-page-actions=""
          className="flex flex-wrap items-center gap-2 max-lg:[&_a]:min-h-11 max-lg:[&_button]:min-h-11"
        >
          {actions}
        </div>
      ) : null}
    </header>
  );
}
