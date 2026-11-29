"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { ShellDestination } from "./navigation";
import { shellActiveTab } from "./shell-navigation";

/** Fits whole links into the desktop slot. Every destination is also in More. */
export function HubPrimaryNav({
  items,
  active,
}: {
  items: readonly ShellDestination[];
  active?: ShellDestination;
}) {
  const t = useTranslations("redesign.shell");
  const navRef = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState<Set<string> | null>(null);

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const links = Array.from(nav.querySelectorAll("a"));
    const activeLink = links.find((link) => link.ariaCurrent === "page");
    const priority = activeLink
      ? [activeLink, ...links.filter((link) => link !== activeLink)]
      : links;
    const fit = () => {
      let remaining = nav.getBoundingClientRect().width;
      if (!remaining) return;
      const next = new Set<string>();
      for (const link of priority) {
        const width = link.getBoundingClientRect().width;
        if (width > remaining) continue;
        remaining -= width;
        next.add(link.dataset.navHref!);
      }
      setVisible((previous) =>
        previous?.size === next.size &&
        [...next].every((href) => previous.has(href))
          ? previous
          : next,
      );
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(nav);
    links.forEach((link) => observer.observe(link));
    return () => observer.disconnect();
  }, [items, active]);

  return (
    <nav
      ref={navRef}
      aria-label={t("hubNavigation")}
      className="relative hidden min-w-0 flex-1 items-center justify-center overflow-clip lg:flex"
    >
      {items.map((item, index) => {
        const show = visible ? visible.has(item.href) : index < 2;
        return (
          <Link
            key={item.href}
            href={item.href}
            data-nav-href={item.href}
            aria-current={active === item ? "page" : undefined}
            className={cn(
              "focus-visible:ring-ring inline-flex min-h-9 w-max shrink-0 items-center rounded-md px-1.5 text-sm font-semibold whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-inset 2xl:px-3",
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
