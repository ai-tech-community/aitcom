import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import type { writerStatusOf } from "@/lib/magazines/review";

export function DeskStatus({
  status,
  label,
}: {
  status: ReturnType<typeof writerStatusOf>;
  label: string;
}) {
  const tDesk = useTranslations("redesign.magazine.next");
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Badge variant="outline" className="font-normal whitespace-normal">
        {label}
      </Badge>
      <span className="text-muted-foreground text-xs">{tDesk(status)}</span>
    </span>
  );
}
