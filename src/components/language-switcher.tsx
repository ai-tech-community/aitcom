"use client";

import { useLocale, useTranslations } from "next-intl";
import { Globe } from "lucide-react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function LanguageSwitcher({
  compact = false,
  presentation = "native",
}: { compact?: boolean; presentation?: "native" | "select" } = {}) {
  const locale = useLocale();
  const t = useTranslations("language");
  const pathname = usePathname();
  const router = useRouter();

  function switchLocale(value: string) {
    const nextLocale = routing.locales.find((candidate) => candidate === value);
    if (nextLocale) {
      router.replace(
        `${pathname}${window.location.search}${window.location.hash}`,
        { locale: nextLocale },
      );
    }
  }

  if (presentation === "select") {
    return (
      <Select value={locale} onValueChange={switchLocale}>
        <SelectTrigger
          aria-label={t("label")}
          className="min-h-11 min-w-36 shadow-none motion-reduce:transition-none"
        >
          <Globe aria-hidden className="size-4" />
          <SelectValue />
        </SelectTrigger>
        <SelectContent
          position="popper"
          align="start"
          className="motion-reduce:animate-none"
        >
          {routing.locales.map((supported) => (
            <SelectItem key={supported} value={supported} className="min-h-11">
              <span lang={supported}>{t(supported)}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <label
      className={cn(
        "border-border text-muted-foreground hover:border-foreground hover:text-foreground focus-within:ring-ring flex items-center gap-1.5 rounded border px-2 py-1 font-mono text-xs transition-colors focus-within:ring-2",
        compact && "w-full border-0 p-0 font-sans text-sm",
      )}
    >
      {compact ? null : (
        <Globe aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
      )}
      <span className="sr-only">{t("label")}</span>
      <select
        value={locale}
        onChange={(event) => switchLocale(event.target.value)}
        className={cn(
          "bg-background min-w-0 cursor-pointer rounded-sm py-0.5 outline-none",
          compact && "min-h-11 w-full px-2",
        )}
      >
        {routing.locales.map((supported) => (
          <option key={supported} value={supported} lang={supported}>
            {t(supported)}
          </option>
        ))}
      </select>
    </label>
  );
}
