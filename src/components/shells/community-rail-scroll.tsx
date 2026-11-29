"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type KeyboardEvent,
} from "react";
import { cn } from "@/lib/utils";

export function revealRailItem(scrollArea: HTMLElement, item: HTMLElement) {
  if (!scrollArea.clientHeight || !scrollArea.contains(item)) return;

  const viewport = scrollArea.getBoundingClientRect();
  const bounds = item.getBoundingClientRect();
  const { scrollPaddingTop, scrollPaddingBottom } =
    getComputedStyle(scrollArea);
  const top = viewport.top + (parseFloat(scrollPaddingTop) || 0);
  const bottom = viewport.bottom - (parseFloat(scrollPaddingBottom) || 0);

  if (bounds.top < top) scrollArea.scrollTop += bounds.top - top;
  else if (bounds.bottom > bottom)
    scrollArea.scrollTop += bounds.bottom - bottom;
}

function scrollPageFromLink(event: KeyboardEvent<HTMLDivElement>) {
  if (
    !event.currentTarget.contains(event.target as Node) ||
    event.defaultPrevented ||
    !(event.target instanceof HTMLAnchorElement) ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey
  ) {
    return;
  }

  // Leave some of the previous viewport visible so readers keep their place.
  const page = window.innerHeight * 0.875;
  const distance: Record<string, number | undefined> = {
    " ": event.shiftKey ? -page : page,
    PageUp: -page,
    PageDown: page,
    ArrowUp: -40,
    ArrowDown: 40,
  };
  const amount = distance[event.key];
  if (typeof amount !== "number") return;
  event.preventDefault();
  window.scrollBy(0, amount);
}

export function CommunityRailScroll({
  children,
  className,
  onKeyDown,
  currentPath,
  ...props
}: ComponentProps<"div"> & { currentPath?: string }) {
  const end = useRef<HTMLDivElement>(null);
  const [hasMore, setHasMore] = useState(false);

  useLayoutEffect(() => {
    if (!currentPath) return;
    const scrollArea = end.current?.parentElement;
    const current = scrollArea?.querySelector<HTMLElement>(
      '[aria-current="page"]',
    );
    if (scrollArea && current) revealRailItem(scrollArea, current);
  }, [currentPath]);

  useEffect(() => {
    const sentinel = end.current;
    if (!sentinel || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      ([entry]) => setHasMore(!entry?.isIntersecting),
      { root: sentinel.parentElement },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      {...props}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        scrollPageFromLink(event);
      }}
      className={cn(
        "min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]",
        hasMore &&
          "mask-b-from-[calc(100%-0.75rem)] mask-b-to-100% has-focus-visible:mask-none",
        className,
      )}
    >
      {children}
      <div ref={end} aria-hidden="true" className="h-px" />
    </div>
  );
}
