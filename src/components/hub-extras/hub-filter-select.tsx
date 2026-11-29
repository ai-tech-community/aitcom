"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** Keep the visible selection available before Radix mounts the options. */
export function HubFilterSelect({
  label,
  value,
  options,
  onChange,
  id,
  className,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  id?: string;
  className?: string;
}) {
  const selected = options.find((option) => option.value === value);
  // Radix reserves the empty string. Prefix all values to keep URL values opaque.
  return (
    <Select
      value={selected ? `option:${selected.value}` : ""}
      onValueChange={(next) => onChange(next.slice("option:".length))}
    >
      <SelectTrigger
        id={id}
        aria-label={label}
        className={cn("max-w-full min-w-0 shadow-none", className)}
      >
        <SelectValue placeholder={label}>{selected?.label}</SelectValue>
      </SelectTrigger>
      <SelectContent
        position="popper"
        align="start"
        className="motion-reduce:animate-none"
      >
        {options.map((option) => (
          <SelectItem
            key={option.value}
            value={`option:${option.value}`}
            className="max-sm:min-h-11"
          >
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export function HubSortSelect(
  props: Omit<ComponentProps<typeof HubFilterSelect>, "label">,
) {
  const t = useTranslations("redesign.hubExtras.filters");
  return <HubFilterSelect {...props} label={t("sort")} />;
}
