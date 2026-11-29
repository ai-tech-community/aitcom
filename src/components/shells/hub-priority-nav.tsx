"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { ShellDestination } from "./navigation";
import { shellActiveTab } from "./shell-navigation";

const tabClass =
  "focus-visible:ring-ring inline-flex min-h-9 shrink-0 items-center rounded-md px-2 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-inset xl:px-3";

/** Fit whole destinations in source order. All are also in the More drawer. */
export function HubPriorityNav({
  items,
  active,
  label,
}: {
  items: readonly ShellDestination[];
  active?: ShellDestination;
  label: string;
}) {
  const nav = useRef<HTMLElement>(null);
  const tabsMeasure = useRef<HTMLDivElement>(null);
  const [visibleItems, setVisibleItems] = useState<readonly ShellDestination[]>(
    [],
  );

  useLayoutEffect(() => {
    const container = nav.current;
    const tabs = tabsMeasure.current;
    if (!container || !tabs) return;
    const fit = () => {
      const available = container.clientWidth;
      const measurements = Array.from(tabs.children, (tab) =>
        tab.getBoundingClientRect(),
      );
      const start = tabs.getBoundingClientRect().left;
      const count = measurements.filter(
        (tab) => tab.right - start <= available,
      ).length;
      const fitting = available ? items.slice(0, count) : [];
      const activeIndex = active ? items.indexOf(active) : -1;
      if (activeIndex >= count && available) {
        const gap = Number.parseFloat(getComputedStyle(tabs).columnGap) || 0;
        const activeWidth = measurements[activeIndex]!.width;
        while (
          fitting.length &&
          measurements[fitting.length - 1]!.right - start + gap + activeWidth >
            available
        ) {
          fitting.pop();
        }
        if (activeWidth <= available) fitting.push(items[activeIndex]!);
      }
      setVisibleItems(fitting);
    };
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    observer.observe(tabs);
    fit();
    return () => observer.disconnect();
  }, [items, active]);

  return (
    <nav
      ref={nav}
      aria-label={label}
      data-hub-priority-nav=""
      className="relative hidden min-w-0 flex-1 items-center lg:flex"
    >
      <div
        className="pointer-events-none invisible absolute inset-x-0 overflow-hidden"
        aria-hidden
      >
        <div ref={tabsMeasure} className="flex w-max gap-1">
          {items.map((item) => (
            <span key={item.href} className={tabClass}>
              {item.label}
            </span>
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 justify-center gap-1">
        {visibleItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active === item ? "page" : undefined}
            className={cn(
              tabClass,
              active === item
                ? cn(shellActiveTab, "font-medium")
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
