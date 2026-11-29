import type { ReactNode } from "react";

export function HubStatRatio({
  part,
  whole,
  formatPercent,
  children,
}: {
  part: number;
  whole: number;
  formatPercent?: (ratio: number) => string;
  children: ReactNode;
}) {
  if (whole <= 0) return null;

  const ratio = part / whole;

  return (
    <>
      <span
        aria-hidden
        className="text-muted-foreground mt-2 flex max-w-36 items-center gap-2 font-mono text-xs leading-none font-normal"
      >
        <span className="bg-border block h-1 min-w-4 flex-1 overflow-hidden rounded-full">
          <span
            className="bg-muted-foreground block h-full rounded-full"
            style={{ width: `${ratio * 100}%` }}
          />
        </span>
        {formatPercent?.(ratio)}
      </span>
      <span className="text-muted-foreground mt-1.5 block text-xs leading-snug font-normal">
        {children}
      </span>
    </>
  );
}
