import { getFormatter, getTranslations } from "next-intl/server";
import { ArrowUpRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import type { WorkEntry } from "./work-entries";

/**
 * Rows of a member's work: the title (a link when there is a page), what
 * kind of work it is when the list mixes kinds, a short detail, and the date.
 */
export async function WorkEntryList({
  entries,
  showKind = false,
  redesigned = false,
}: {
  entries: readonly WorkEntry[];
  /** Name each row's kind, for a list that mixes them (Recent work). */
  showKind?: boolean;
  redesigned?: boolean;
}) {
  const [t, tPortfolio, tStage, format] = await Promise.all([
    getTranslations("memberProfile.work"),
    getTranslations("portfolio"),
    getTranslations("launchpad.stage"),
    getFormatter(),
  ]);

  const detailLabel = (entry: WorkEntry): string | null => {
    const { detail } = entry;
    if (!detail) return null;
    if (detail.type === "stage") {
      return tStage.has(detail.stage) ? tStage(detail.stage) : null;
    }
    if (detail.type === "upcoming") return t("upcoming");
    if (detail.type === "portfolio") {
      return (
        [
          detail.featured && tPortfolio("featured"),
          detail.available && tPortfolio("available"),
        ]
          .filter(Boolean)
          .join(" · ") || null
      );
    }
    switch (detail.outcome) {
      case "winner":
        return t("certificateWinner");
      case "participant":
        return t("certificateParticipant");
      case "course":
        return t("certificateCourse");
    }
  };

  return (
    <ul className="divide-border divide-y">
      {entries.map((entry) => {
        const title = entry.title ?? t("hackathonUntitled");
        const meta = [
          showKind ? t(`kind.${entry.kind}`) : null,
          detailLabel(entry),
        ].filter(Boolean);
        return (
          <li
            key={entry.key}
            className={cn(
              "flex items-baseline justify-between gap-4 py-3",
              redesigned && "items-center gap-2 sm:gap-4",
            )}
          >
            <div className="min-w-0 space-y-0.5">
              {entry.href ? (
                <Link
                  href={entry.href}
                  className={cn(
                    "hover:text-foreground focus-visible:ring-ring/50 block truncate rounded-sm text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]",
                    redesigned &&
                      "flex min-h-11 items-center gap-2 wrap-break-word whitespace-normal",
                  )}
                >
                  {redesigned ? (
                    <>
                      <span>{title}</span>
                      <ArrowUpRight
                        aria-hidden
                        className="text-muted-foreground size-3.5 shrink-0"
                      />
                    </>
                  ) : (
                    title
                  )}
                </Link>
              ) : (
                <p
                  className={cn(
                    "truncate text-sm font-medium",
                    redesigned && "wrap-break-word whitespace-normal",
                  )}
                >
                  {title}
                </p>
              )}
              {meta.length > 0 && (
                <p className="text-muted-foreground text-xs">
                  {meta.join(" · ")}
                </p>
              )}
            </div>
            {entry.date && (
              <time
                dateTime={entry.date}
                className="text-muted-foreground shrink-0 font-mono text-xs tabular-nums"
              >
                {format.dateTime(new Date(entry.date), {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </time>
            )}
          </li>
        );
      })}
    </ul>
  );
}
