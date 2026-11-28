"use client";

import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";

// Role is a categorical attribute (not a status), so it uses a neutral
// secondary Badge whose label carries the meaning — per DESIGN.md.
export function RoleBadge({
  role,
  redesigned = false,
}: {
  role?: string | null;
  redesigned?: boolean;
}) {
  const t = useTranslations("forum");
  if (!role || role === "member") return null;
  return (
    <Badge
      variant="secondary"
      className={
        redesigned
          ? "rounded-md font-sans"
          : "px-1.5 py-0.5 font-mono text-xs font-semibold tracking-wider uppercase"
      }
    >
      {redesigned &&
      (role === "admin" || role === "moderator" || role === "contributor")
        ? t(role)
        : role}
    </Badge>
  );
}
