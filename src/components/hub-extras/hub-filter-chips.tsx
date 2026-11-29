import { X } from "lucide-react";
import { useTranslations } from "next-intl";

export type HubFilterChip<T> = {
  id: string;
  label: string;
  value: string;
  clear: Partial<T>;
};

export type HubFilterField<T> = {
  name: {
    [K in keyof T]-?: T[K] extends string | undefined ? K : never;
  }[keyof T] &
    string;
  id: string;
  label: string;
  allLabel: string;
  options: { value: string; label: string }[];
  change: (value: string) => Partial<T>;
};

export function hubFilterChips<T>(
  query: T,
  fields: readonly HubFilterField<T>[],
): HubFilterChip<T>[] {
  return fields.flatMap(({ id, name, label, options, change }) => {
    const selected = query[name];
    if (typeof selected !== "string" || !selected || selected === "all") {
      return [];
    }
    const value = options.find((option) => option.value === selected)?.label;
    return [{ id, label, value: value ?? selected, clear: change("all") }];
  });
}

export function HubFilterChips<T>({
  chips,
  onChange,
}: {
  chips: readonly HubFilterChip<T>[];
  onChange: (changes: Partial<T>) => void;
}) {
  const t = useTranslations("redesign.hubSlim");

  if (!chips.length) return null;

  return (
    <ul aria-label={t("appliedFilters")} className="flex flex-wrap gap-2">
      {chips.map(({ id, label, value, clear }) => (
        <li key={id} className="max-w-full min-w-0">
          <button
            type="button"
            aria-label={t("removeFilter", { label, value })}
            onClick={() => onChange(clear)}
            className="border-border text-foreground hover:bg-secondary focus-visible:ring-ring inline-flex min-h-7 max-w-full items-center gap-2 rounded-full border px-3 text-left text-sm outline-none focus-visible:ring-2 max-sm:min-h-11"
          >
            <span className="min-w-0 wrap-anywhere">
              <span className="text-muted-foreground">{label} · </span>
              {value}
            </span>
            <X className="size-3.5 shrink-0" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  );
}
