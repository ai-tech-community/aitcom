"use client";

import { useTranslations } from "next-intl";
import type { Ref } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { magazineAutoDraftPath } from "@/lib/magazines/paths";
import type { IssueStatus, ScheduleOrigin } from "@/lib/magazines/values";

import { useScheduleTime } from "../use-schedule-time";

/** Where this draft came from, and whether it will publish without an editor. */
export function AutoDraftNotice({
  slug,
  status,
  scheduledVia,
  scheduledFor,
  onStop,
  stopping,
  onLeave,
  editorial,
  ref,
}: {
  slug: string;
  status: IssueStatus;
  scheduledVia: ScheduleOrigin | null;
  scheduledFor: string | null;
  onStop: () => void;
  stopping: boolean;
  editorial?: boolean;
  onLeave?: (href: string) => Promise<void>;
  /** Stable focus destination after the Stop button disappears. */
  ref?: Ref<HTMLElement>;
}) {
  const t = useTranslations("magazineEditor.builder.autoDraft");
  const displayTime = useScheduleTime();
  const href = magazineAutoDraftPath(slug);
  const automatic =
    status === "scheduled" && scheduledVia === "auto" && scheduledFor;

  return (
    <section
      ref={ref}
      role="region"
      aria-label={t("regionLabel")}
      tabIndex={-1}
      className="focus-visible:ring-ring/50 flex min-w-0 flex-col items-start gap-3 rounded-md border p-3 text-sm outline-none focus-visible:ring-[3px]"
    >
      <p>
        {automatic
          ? t.rich("scheduled", {
              time: displayTime(scheduledFor),
              timestamp: (chunks) => (
                <span className="font-mono">{chunks}</span>
              ),
            })
          : status === "draft"
            ? t("draft")
            : t("label")}
      </p>
      <Link
        href={href}
        className={
          editorial
            ? "inline-flex min-h-11 items-center underline underline-offset-4 sm:min-h-8"
            : "underline underline-offset-4"
        }
        {...(onLeave && {
          onNavigate: (event: { preventDefault: () => void }) => {
            event.preventDefault();
            void onLeave(href);
          },
        })}
      >
        {t("changePicks")}
      </Link>
      {automatic && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-auto min-h-8 max-w-full whitespace-normal"
          onClick={onStop}
          disabled={stopping}
        >
          {t("stop")}
        </Button>
      )}
    </section>
  );
}
