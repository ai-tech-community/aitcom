import { cn } from "@/lib/utils";
import "@/styles/magazine.css";

import { CoverEdition } from "./cover-edition";
import { issueNumberText } from "./issue-dateline";
import { MagazineArtwork } from "./magazine-artwork";

/** What a cover is drawn from. */
export type CoverArtIssue = {
  number: number;
  coverImageUrl: string | null;
  title: string;
  magazine: { name: string };
  coverAlt?: string | null;
};

/**
 * How large a cover is drawn. `thumb` is a small row thumbnail (the stand-in
 * shows the issue number only); `card` a shelf or grid cover; `hero` the
 * issue page's large cover, whose stand-in is typeset like a printed cover:
 * issue number, masthead and the issue title as its lead.
 */
export type CoverArtSize = "thumb" | "card" | "hero";

/**
 * The cover art of an issue: its cover image, or a typeset stand-in with the
 * magazine name and issue number.
 *
 * Alt text is the cover's own description when an editor wrote one. An empty
 * alt stays decorative: the card or page heading already names the issue.
 */
export function IssueCoverArt({
  issue,
  size = "card",
  className,
  artworkFallback = false,
}: {
  issue: CoverArtIssue;
  size?: CoverArtSize;
  className?: string;
  artworkFallback?: boolean;
}) {
  const coverUrl = artworkFallback
    ? issue.coverImageUrl?.trim()
    : issue.coverImageUrl;
  const typeset =
    size === "thumb" ? (
      <div
        aria-hidden="true"
        className={cn(
          "text-muted-foreground flex size-full items-center justify-center font-mono",
          artworkFallback ? "magazine-cover-fallback-edition" : "text-xs",
        )}
      >
        {issueNumberText(issue.number)}
      </div>
    ) : artworkFallback ? (
      <div
        aria-hidden="true"
        className="bg-background text-foreground @container flex size-full flex-col"
      >
        <div className="flex min-h-0 grow flex-col justify-between gap-1 p-[9cqw]">
          <span className="magazine-cover-fallback-name line-clamp-2 border-b border-current pb-1.5 leading-tight break-words">
            {issue.magazine.name}
          </span>
          <span className="magazine-cover-fallback-title line-clamp-4 leading-[1.04] text-pretty break-words">
            {issue.title}
          </span>
          <span className="magazine-cover-fallback-edition border-t border-current pt-1.5 font-mono leading-tight break-words">
            <CoverEdition number={issue.number} />
          </span>
        </div>
      </div>
    ) : size === "hero" ? (
      <div
        aria-hidden="true"
        className="flex size-full flex-col justify-between gap-6 p-6 @3xl:p-8"
      >
        <span className="text-muted-foreground font-mono text-xs">
          {issueNumberText(issue.number)}
        </span>
        <span className="flex flex-col gap-3">
          <span className="text-3xl leading-none font-bold tracking-tight break-words @3xl:text-4xl">
            {issue.magazine.name}
          </span>
          <span className="line-clamp-4 text-lg leading-snug font-semibold text-balance break-words">
            {issue.title}
          </span>
        </span>
      </div>
    ) : (
      <div
        aria-hidden="true"
        className="flex size-full flex-col justify-between p-3"
      >
        <span className="text-muted-foreground font-mono text-xs">
          {issueNumberText(issue.number)}
        </span>
        <span className="line-clamp-3 text-sm leading-tight font-semibold tracking-tight break-words">
          {issue.magazine.name}
        </span>
      </div>
    );
  return (
    <div
      className={cn(
        "bg-secondary relative aspect-[3/4] w-full overflow-hidden rounded-lg border",
        className,
      )}
    >
      {coverUrl ? (
        artworkFallback ? (
          <MagazineArtwork
            src={coverUrl}
            alt={issue.coverAlt ?? ""}
            className="absolute inset-0 size-full object-cover"
            fallback={typeset}
          />
        ) : (
          // Any host an editor links to: next/image only serves listed hosts.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={coverUrl}
            alt={issue.coverAlt ?? ""}
            className="size-full object-cover"
          />
        )
      ) : (
        typeset
      )}
    </div>
  );
}
