"use client";

import { useLayoutEffect, useRef, useState } from "react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { ShellDestination } from "./navigation";
import { shellActiveTab } from "./shell-navigation";

const tabClass =
  "focus-visible:ring-ring inline-flex min-h-9 w-max shrink-0 items-center rounded-md px-2 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-inset xl:px-3";

/** Keep every destination in the document and fit whole links in source order. */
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
  const [visible, setVisible] = useState<ReadonlySet<string>>();

  useLayoutEffect(() => {
    const container = nav.current;
    if (!container) return;
    const links = Array.from(container.querySelectorAll("a"));
    const activeIndex = active ? items.indexOf(active) : -1;

    function fit() {
      if (!container) return;
      const available = container.clientWidth;
      if (!available) return;
      const gap = Number.parseFloat(getComputedStyle(container).columnGap) || 0;
      const widths = links.map((link) => link.getBoundingClientRect().width);
      let count = 0;
      let used = 0;
      for (const width of widths) {
        const next = used + (count ? gap : 0) + width;
        if (next > available) break;
        used = next;
        count++;
      }

      const activeWidth = widths[activeIndex];
      const includeActive =
        activeIndex >= count &&
        activeWidth !== undefined &&
        activeWidth <= available;
      if (includeActive) {
        while (count > 0 && used + gap + activeWidth > available) {
          used -= widths[--count]! + (count ? gap : 0);
        }
      }

      const next = new Set(items.slice(0, count).map(({ href }) => href));
      if (includeActive && active) next.add(active.href);
      setVisible((previous) =>
        previous?.size === next.size &&
        [...next].every((href) => previous.has(href))
          ? previous
          : next,
      );
    }

    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(container);
    links.forEach((link) => observer.observe(link));
    return () => observer.disconnect();
  }, [items, active]);

  return (
    <nav
      ref={nav}
      aria-label={label}
      data-hub-priority-nav=""
      className="relative hidden min-w-0 flex-1 items-center justify-center gap-1 overflow-clip lg:flex"
    >
      {items.map((item, index) => {
        const show = visible ? visible.has(item.href) : index < 2;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active === item ? "page" : undefined}
            data-hub-visible={show ? "" : undefined}
            aria-hidden={show ? undefined : true}
            tabIndex={show ? undefined : -1}
            className={cn(
              tabClass,
              !show && "invisible absolute start-0",
              active === item
                ? shellActiveTab
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
