"use client";

import { useTranslations } from "next-intl";
import { useId, type ComponentProps } from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/** A labelled picker. GET forms use a native select so they work before hydration. */
export function HubFilterSelect({
  label,
  name,
  value,
  options,
  onChange,
  id,
  className,
}: {
  label: string;
  name?: string;
  value: string;
  options: readonly { value: string; label: string }[];
  onChange: (value: string) => void;
  id?: string;
  className?: string;
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const selected = options.find((option) => option.value === value);

  return (
    <div className={cn("grid max-w-full min-w-0 gap-1", className)}>
      <label
        htmlFor={fieldId}
        className="text-muted-foreground text-xs font-medium"
      >
        {label}
      </label>
      {name ? (
        <select
          id={fieldId}
          name={name}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          data-slot="select-trigger"
          className="border-input bg-background focus-visible:ring-ring min-h-9 min-w-0 rounded-md border px-2 text-sm focus-visible:ring-2 max-sm:min-h-11"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        // Radix reserves the empty string. Prefix all values to keep URL values opaque.
        <Select
          value={selected ? `option:${selected.value}` : ""}
          onValueChange={(next) => onChange(next.slice("option:".length))}
        >
          <SelectTrigger
            id={fieldId}
            className="max-w-full min-w-0 shadow-none"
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
      )}
    </div>
  );
}

export function HubSortSelect(
  props: Omit<ComponentProps<typeof HubFilterSelect>, "label">,
) {
  const t = useTranslations("redesign.hubExtras.filters");
  return <HubFilterSelect {...props} label={t("sort")} />;
}
