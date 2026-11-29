"use client";

import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { usePathname, useRouter } from "@/i18n/navigation";

export function HubSearchField({
  query,
  label,
  placeholder = label,
  params,
}: {
  query: string;
  label: string;
  placeholder?: string;
  params?: Record<string, string>;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [draft, setDraft] = useState(query);
  const lastSent = useRef(query);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (query !== lastSent.current) {
      if (timer.current) clearTimeout(timer.current);
      lastSent.current = query;
      setDraft(query);
    }
  }, [query]);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  function navigate(value: string) {
    if (timer.current) clearTimeout(timer.current);
    const q = value.trim();
    if (q === lastSent.current) return;
    lastSent.current = q;
    const next = new URLSearchParams(params);
    if (q) next.set("q", q);
    router.replace(next.size ? `${pathname}?${next}` : pathname, {
      scroll: false,
    });
  }

  return (
    <form
      method="get"
      role="search"
      data-hub-list-search=""
      className="min-w-0 flex-1"
      onSubmit={(event) => {
        event.preventDefault();
        navigate(draft);
      }}
    >
      {Object.entries(params ?? {}).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <Input
        data-hub-search=""
        name="q"
        type="search"
        aria-label={label}
        placeholder={placeholder}
        maxLength={200}
        value={draft}
        onChange={(event) => {
          const value = event.target.value;
          setDraft(value);
          if (timer.current) clearTimeout(timer.current);
          timer.current = setTimeout(() => navigate(value), 300);
        }}
      />
    </form>
  );
}
