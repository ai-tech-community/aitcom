"use client";

import { useId, useState, type ComponentProps } from "react";
import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const mobileBreakpoints = {
  md: { trigger: "md:hidden", panel: "max-md:hidden" },
  lg: { trigger: "lg:hidden", panel: "max-lg:hidden" },
} as const;

export function useHubFilterDisclosure({
  count,
  active,
  activeCount,
  mobile,
  triggerClassName,
}: {
  count?: number;
  active: boolean;
  activeCount: number;
  mobile?: keyof typeof mobileBreakpoints;
  triggerClassName?: string;
}) {
  const id = useId();
  const [expanded, setExpanded] = useState<boolean>();
  const open = expanded ?? active;
  const compact = count !== undefined && count <= 5;
  const responsive = mobile && mobileBreakpoints[mobile];

  return {
    trigger:
      compact || responsive ? (
        <HubFiltersButton
          count={activeCount}
          className={cn(
            "shrink-0",
            !compact && responsive?.trigger,
            triggerClassName,
          )}
          aria-controls={id}
          aria-expanded={open}
          onClick={() => setExpanded(!open)}
        />
      ) : null,
    panelId: id,
    panelVisibility: !open
      ? compact
        ? "hidden"
        : responsive?.panel
      : undefined,
  };
}

function HubFiltersButton({
  count,
  ...props
}: ComponentProps<typeof Button> & { count: number }) {
  const t = useTranslations("redesign.hubExtras.list");
  return (
    <Button
      type="button"
      variant="outline"
      data-hub-list-control=""
      aria-label={count ? t("activeFilters", { count }) : undefined}
      {...props}
    >
      <SlidersHorizontal aria-hidden />
      {t("filters")}
      {count > 0 ? (
        <span
          aria-hidden
          className="bg-muted rounded-full px-1.5 text-xs tabular-nums"
        >
          {count}
        </span>
      ) : null}
    </Button>
  );
}
