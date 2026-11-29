"use client";

import { useId, useState, type ReactNode } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { HubFilterChips, type HubFilterChip } from "./hub-filter-chips";

type FilterBarProps<T> = {
  search: ReactNode;
  sort: ReactNode;
  actions?: ReactNode;
  values: T;
  reset: Partial<T>;
  activeCount: number;
  searchActive?: boolean;
  chips?: readonly HubFilterChip<T>[];
  onChange: (changes: Partial<T>) => void;
  fields: (values: T, change: (changes: Partial<T>) => void) => ReactNode;
};

export function HubFilterBar<T extends object>({
  search,
  sort,
  actions,
  values,
  reset,
  activeCount,
  searchActive = false,
  chips,
  onChange,
  fields,
}: FilterBarProps<T>) {
  const t = useTranslations("redesign.hubSlim");
  const common = useTranslations("common");
  const panelId = useId();
  const [expanded, setExpanded] = useState<boolean>();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState<Partial<T>>({});
  const active = activeCount > 0 || searchActive;
  const open = expanded ?? active;
  const label = activeCount
    ? t("activeFilters", { count: activeCount })
    : t("filters");
  const triggerClass = "h-10 shrink-0 shadow-none max-sm:h-11";
  const triggerContent = (
    <>
      <SlidersHorizontal aria-hidden />
      {t("filters")}
      {activeCount > 0 && (
        <span
          aria-hidden
          className="bg-muted text-foreground rounded-full px-1.5 font-mono text-xs tabular-nums"
        >
          {activeCount}
        </span>
      )}
    </>
  );

  function changeSheet(open: boolean) {
    setDraft({});
    setSheetOpen(open);
  }

  return (
    <div data-hub-filter-bar="" className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 basis-full sm:flex-1">{search}</div>
        <div className="min-w-0 flex-1 sm:w-40 sm:flex-none">{sort}</div>
        <Button
          type="button"
          variant="outline"
          className={cn(triggerClass, "hidden sm:inline-flex")}
          aria-label={label}
          aria-controls={panelId}
          aria-expanded={open}
          onClick={() => setExpanded(!open)}
        >
          {triggerContent}
        </Button>
        <Sheet open={sheetOpen} onOpenChange={changeSheet}>
          <SheetTrigger asChild>
            <Button
              type="button"
              variant="outline"
              aria-label={label}
              className={cn(triggerClass, "sm:hidden")}
            >
              {triggerContent}
            </Button>
          </SheetTrigger>
          <SheetContent
            data-hub-filter-sheet=""
            side="bottom"
            showCloseButton={false}
            aria-describedby={undefined}
            className="max-h-[min(85dvh,38rem)] gap-0 pb-[env(safe-area-inset-bottom)] motion-reduce:animate-none! motion-reduce:transition-none!"
          >
            <div className="border-border flex items-center justify-between gap-2 border-b px-4 py-1.5">
              <SheetTitle>{t("filters")}</SheetTitle>
              <SheetClose asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-11"
                  aria-label={common("close")}
                >
                  <X aria-hidden />
                </Button>
              </SheetClose>
            </div>
            <div
              data-hub-filter-grid=""
              className="grid min-h-0 grid-cols-2 items-end gap-3 overflow-y-auto overscroll-contain p-4 [&_[data-slot=select-trigger]]:min-h-11 [&_[data-slot=select-trigger]]:w-full"
            >
              {fields({ ...values, ...draft }, (changes) =>
                setDraft((previous) => ({ ...previous, ...changes })),
              )}
            </div>
            <div className="border-border flex justify-between gap-2 border-t p-4">
              <Button
                type="button"
                variant="ghost"
                className="min-h-11"
                onClick={() => setDraft(reset)}
              >
                {t("clearAll")}
              </Button>
              <Button
                type="button"
                variant="ink"
                className="min-h-11"
                onClick={() => {
                  if (Object.keys(draft).length) onChange(draft);
                  changeSheet(false);
                }}
              >
                {t("apply")}
              </Button>
            </div>
          </SheetContent>
        </Sheet>
        {actions && (
          <div className="flex min-w-0 basis-full flex-wrap items-end gap-2 sm:basis-auto">
            {actions}
          </div>
        )}
      </div>
      {chips && <HubFilterChips chips={chips} onChange={onChange} />}
      <div
        id={panelId}
        hidden={!open || sheetOpen}
        data-hub-filter-panel=""
        className={cn(
          "border-border border-y py-3",
          !active && "max-sm:hidden",
        )}
      >
        {open && !sheetOpen && (
          <>
            <div
              data-hub-filter-grid=""
              className="grid grid-cols-2 items-end gap-3 lg:grid-cols-3 xl:grid-cols-6 [&_[data-slot=select-trigger]]:w-full max-sm:[&_[data-slot=select-trigger]]:min-h-11"
            >
              {fields(values, onChange)}
            </div>
            <div className="mt-1 flex justify-end">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="max-sm:min-h-11"
                onClick={() => onChange(reset)}
              >
                {t("clearAll")}
              </Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
