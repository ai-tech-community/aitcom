import type { ReactNode } from "react";

import { Link } from "@/i18n/navigation";
import { issuePath } from "@/lib/magazines/paths";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { cn } from "@/lib/utils";
import type { IssueCard } from "@/server/magazines/reading";

import { IssueCoverArt } from "./issue-cover-art";
import { useIssueDateline } from "./issue-dateline";

export {
  IssueCoverArt,
  type CoverArtIssue,
  type CoverArtSize,
} from "./issue-cover-art";

/**
 * One issue as a cover card that links to its reading page: the cover,
 * "Issue 04 · November 2026" and the title. Shared by the issue page's
 * past issues, the `/magazines` home, a magazine's shelf and the community
 * Magazine tab (preflight F9). `stacked` puts the cover above the text
 * (shelves and grids); `row` puts a small cover beside it (narrow rails).
 */
export function IssueCoverCard({
  issue,
  variant = "stacked",
  showMagazine = false,
  badge,
  className,
}: {
  issue: IssueCard;
  variant?: "stacked" | "row";
  /** Name the magazine too: for lists that mix magazines (the home). */
  showMagazine?: boolean;
  /** A quiet label beside the dateline, e.g. "Members only" on a shelf. */
  badge?: ReactNode;
  className?: string;
}) {
  const dateline = useIssueDateline(issue);
  const row = variant === "row";
  return (
    <Link
      href={issuePath(issue.magazine, issue)}
      className={cn(
        "group flex min-w-0 gap-2",
        row ? "flex-row items-start gap-3" : "flex-col",
        className,
      )}
    >
      <IssueCoverArt
        issue={issue}
        size={row ? "thumb" : "card"}
        artworkFallback={isOpenCommunitiesEnabled()}
        className={cn(row && "w-14 shrink-0")}
      />
      <span className="flex min-w-0 flex-col gap-1">
        {showMagazine && (
          <span className="text-sm leading-tight font-semibold break-words">
            {issue.magazine.name}
          </span>
        )}
        <span className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground font-mono text-xs">
            {dateline}
          </span>
          {badge}
        </span>
        <span className="text-sm leading-snug font-medium text-balance break-words underline-offset-4 group-hover:underline">
          {issue.title}
        </span>
      </span>
    </Link>
  );
}
