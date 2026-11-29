"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function CommunityRailScroll({
  children,
  className,
  ...props
}: ComponentProps<"div">) {
  const end = useRef<HTMLDivElement>(null);
  const [hasMore, setHasMore] = useState(false);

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
      className={cn(
        "min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]",
        hasMore && "mask-b-from-[calc(100%-0.75rem)] mask-b-to-100%",
        className,
      )}
    >
      {children}
      <div ref={end} aria-hidden="true" className="h-px" />
    </div>
  );
}
