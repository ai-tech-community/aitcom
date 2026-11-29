"use client";

import { useLayoutEffect, useRef, useState, type RefObject } from "react";

export function notificationRows(list: HTMLUListElement | null) {
  return [...(list?.querySelectorAll<HTMLLIElement>("[data-notice-id]") ?? [])];
}

/** Fit the initial viewport to row dividers without snapping during scrolling. */
export function useWholeNotificationRows(
  enabled: boolean,
  list: RefObject<HTMLUListElement | null>,
  layoutKey: string,
) {
  const viewport = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useLayoutEffect(() => {
    if (!enabled || !viewport.current) return;
    const element = viewport.current;
    let fitted = false;

    function checkOverflow() {
      setMore(
        element.scrollHeight - element.scrollTop > element.clientHeight + 1,
      );
    }

    function measure() {
      const rows = notificationRows(list.current);
      fitted = rows.length > 0;
      const chrome = [...(element.parentElement?.parentElement?.children ?? [])]
        .filter((node) => node.hasAttribute("data-inbox-chrome"))
        .reduce((sum, node) => sum + node.getBoundingClientRect().height, 0);
      const available = Number.parseFloat(
        getComputedStyle(element).getPropertyValue(
          "--radix-popover-content-available-height",
        ),
      );
      const budget = Math.max(
        72,
        Math.floor(
          Math.min(
            window.innerHeight * 0.54,
            416,
            Number.isFinite(available) ? available - chrome - 4 : Infinity,
          ),
        ),
      );
      const offset = element.getBoundingClientRect().top - element.scrollTop;
      const bottom = rows
        .map((row) => row.getBoundingClientRect().bottom - offset)
        .filter((edge) => edge > 0 && edge <= budget)
        .at(-1);
      element.style.minHeight = rows.length ? "0px" : "";
      element.style.height = rows.length
        ? `${Math.ceil(bottom ?? budget)}px`
        : "";
      checkOverflow();
    }

    measure();
    const observer = new MutationObserver(() => {
      if (fitted) checkOverflow();
      else measure();
    });
    observer.observe(element, { childList: true, subtree: true });
    window.addEventListener("resize", measure);
    element.addEventListener("scroll", checkOverflow, { passive: true });
    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", checkOverflow);
      window.removeEventListener("resize", measure);
    };
  }, [enabled, list, layoutKey]);
  return { viewport, more };
}
