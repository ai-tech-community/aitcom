import type { ReactNode } from "react";
import { useTranslations } from "next-intl";

export function ShellUnreadBadge({
  count,
  label,
  countOnly = false,
}: {
  count: number;
  label: string;
  countOnly?: boolean;
}) {
  const t = useTranslations("redesign.shell");
  if (count <= 0) return null;
  const value = count > 99 ? "99+" : count;
  const number = (part: ReactNode) => (
    <span className="font-mono tabular-nums">{part}</span>
  );
  return (
    <span
      aria-hidden
      data-shell-unread=""
      title={label}
      className="bg-secondary text-foreground inline-flex min-h-4 shrink-0 items-center justify-center rounded-sm px-1 text-xs leading-none font-medium whitespace-nowrap"
    >
      <span>
        {countOnly
          ? number(value)
          : t.rich("unreadShort", { count: value, number })}
      </span>
    </span>
  );
}
