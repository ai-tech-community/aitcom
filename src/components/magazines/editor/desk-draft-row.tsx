import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Draft metadata, its edit route, and an optional overflow control. */
export function DeskDraftRow({
  title,
  editHref,
  children,
  actions,
  note,
}: {
  title: string;
  editHref?: string;
  children: ReactNode;
  actions?: ReactNode;
  note?: ReactNode;
}) {
  const t = useTranslations("redesign.magazine.desk");

  return (
    <li className="flex min-w-0 flex-col gap-2 px-2 py-3">
      <div className="flex items-start justify-between gap-2">
        <div className="grid min-w-0 justify-items-start gap-1">
          <p className="text-sm font-medium break-words">{title}</p>
          {children}
        </div>
        {actions}
      </div>
      {note}
      {editHref && (
        <Button variant="outline" size="sm" className="self-start" asChild>
          <Link href={editHref}>
            {t("continueEditing")}
            <span className="sr-only"> {t("draftName", { title })}</span>
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      )}
    </li>
  );
}
