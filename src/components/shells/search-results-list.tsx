"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { CommandList } from "@/components/ui/command";

export function SearchResultsList({
  children,
  label,
  loading,
  status,
}: {
  children: ReactNode;
  label: string;
  loading: boolean;
  status: ReactNode;
}) {
  const scroll = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);

  useLayoutEffect(() => {
    const viewport = scroll.current;
    if (!viewport) return;
    viewport.scrollTop = 0;
    function measure() {
      if (viewport) {
        setMore(
          viewport.scrollHeight - viewport.scrollTop >
            viewport.clientHeight + 1,
        );
      }
    }
    const observer = new ResizeObserver(() => {
      const input = document.activeElement;
      if (input && input.getAttribute("aria-controls") === list.current?.id) {
        viewport
          .querySelector('[cmdk-item][aria-selected="true"]')
          ?.scrollIntoView({ block: "nearest" });
      }
      measure();
    });
    observer.observe(viewport);
    if (content.current) observer.observe(content.current);
    viewport.addEventListener("scroll", measure, { passive: true });
    measure();
    return () => {
      observer.disconnect();
      viewport.removeEventListener("scroll", measure);
    };
  }, []);

  return (
    <div
      className="border-border relative flex min-h-0 flex-1 flex-col overflow-hidden border-t"
      aria-busy={loading}
    >
      <div
        ref={scroll}
        data-search-viewport=""
        className="min-h-0 flex-1 scroll-py-4 overflow-y-auto overscroll-contain"
      >
        <div ref={content} className="px-2 pt-2 pb-3 sm:px-3">
          {status}
          <CommandList
            ref={list}
            className="[&_[cmdk-group]+[cmdk-group]]:border-border max-h-none overflow-visible [&_[cmdk-group]+[cmdk-group]]:mt-1 [&_[cmdk-group]+[cmdk-group]]:border-t [&_[cmdk-group]+[cmdk-group]]:pt-2"
            label={label}
          >
            {children}
          </CommandList>
        </div>
      </div>
      {more && (
        <div
          aria-hidden
          data-search-fade=""
          className="from-background pointer-events-none absolute inset-x-0 bottom-0 h-4 bg-linear-to-t to-transparent"
        />
      )}
    </div>
  );
}
