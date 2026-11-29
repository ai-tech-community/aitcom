import { Link } from "@/i18n/navigation";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { issuePath } from "@/lib/magazines/paths";
import {
  issueNumberText,
  useIssueDateline,
} from "@/components/magazines/reading/issue-dateline";
import { useTranslations } from "next-intl";
import { IssueCoverArt } from "@/components/magazines/reading/issue-cover-card";
import { MoreLink } from "@/components/ui/more-link";
import { SectionLabel } from "@/components/ui/section-label";
import type { MagazineCard } from "@/server/magazines/reading";
import {
  communityCoverStyle,
  coverTone,
  coverVariation,
} from "./home-cover-tone";

import { HomeMagazineCarousel } from "./home-magazine-carousel";

const issuePatterns = [
  "bg-[repeating-linear-gradient(135deg,var(--issue-line)_0_1px,transparent_1px_15px)]",
  "bg-[linear-gradient(var(--issue-line)_1px,transparent_1px),linear-gradient(90deg,var(--issue-line)_1px,transparent_1px)] bg-size-[18px_18px]",
  "bg-[repeating-radial-gradient(circle_at_85%_50%,transparent_0_12px,var(--issue-line)_12px_13px)]",
] as const;

/** One newest readable issue per magazine; visibility is resolved by the read model. */
export function HomeMagazines({
  magazines,
}: {
  magazines: readonly MagazineCard[];
}) {
  const t = useTranslations("homeDiscovery");
  if (!magazines.length) return null;
  return (
    <section
      aria-labelledby="home-magazines-title"
      className="hub-page-column px-6 py-10 sm:px-12"
    >
      <SectionLabel id="home-magazines-title" className="pb-4">
        {t("magazines")}
      </SectionLabel>
      <p className="text-muted-foreground mt-4 max-w-prose text-sm">
        {t("magazinesIntro")}
      </p>
      <HomeMagazineShelf magazines={magazines} />
      <div className="mt-6 text-right">
        <MoreLink href="/magazines">{t("allMagazines")}</MoreLink>
      </div>
    </section>
  );
}

export function HomeMagazineShelf({
  magazines,
  redesigned = false,
}: {
  magazines: readonly MagazineCard[];
  redesigned?: boolean;
}) {
  const t = useTranslations("homeDiscovery");
  const shown = magazines.slice(0, 4);
  const showDirectory = redesigned && shown.length < 4;
  const tileCount = shown.length + Number(showDirectory);
  const Shelf = redesigned ? HomeMagazineCarousel : "ul";
  return (
    <Shelf
      className={cn(
        "grid gap-x-5 gap-y-8 lg:gap-x-8",
        redesigned
          ? "max-sm:-mx-1 max-sm:snap-x max-sm:snap-mandatory max-sm:auto-cols-[72%] max-sm:grid-flow-col max-sm:overflow-x-auto max-sm:px-1 max-sm:pt-1 max-sm:pb-3 sm:grid-cols-2"
          : "mt-6 grid-cols-2 md:grid-cols-4",
        redesigned && tileCount === 3 && "lg:grid-cols-3",
        redesigned && tileCount === 4 && "lg:grid-cols-4",
      )}
    >
      {shown.map((magazine) => (
        <li
          key={magazine.id}
          className={cn(
            "min-w-0",
            redesigned && "relative max-sm:snap-start max-sm:scroll-ms-1",
          )}
        >
          <HomeMagazineIssue
            magazine={magazine}
            presentation={redesigned ? "shelf" : "legacy"}
          />
          <p className={cn("text-muted-foreground mt-2 text-xs break-words")}>
            {magazine.community.name}
          </p>
        </li>
      ))}
      {showDirectory && (
        <li className="min-w-0 max-sm:snap-start max-sm:scroll-ms-1">
          <Link
            href="/magazines"
            className="group border-border bg-background hover:bg-muted/40 focus-visible:ring-ring flex aspect-[3/4] w-full flex-col justify-end gap-4 rounded-lg border p-5 outline-none focus-visible:ring-2 sm:p-7"
          >
            <span className="max-w-[12ch] text-xl leading-tight font-semibold tracking-tight wrap-anywhere underline-offset-4 group-hover:underline sm:text-2xl">
              {t("allMagazines")}
            </span>
            <ArrowRight aria-hidden className="size-5" />
          </Link>
        </li>
      )}
    </Shelf>
  );
}

export function HomeMagazineIssue({
  magazine,
  presentation,
}: {
  magazine: MagazineCard;
  presentation: "legacy" | "shelf";
}) {
  const issue = magazine.latest;
  const dateline = useIssueDateline(issue);
  const designedCover = presentation !== "legacy" && !issue.coverImageUrl;
  const pattern =
    issuePatterns[
      coverVariation(magazine.community.slug) % issuePatterns.length
    ];
  return (
    <Link
      href={issuePath(issue.magazine, issue)}
      className="group focus-visible:ring-ring/50 flex min-w-0 flex-col gap-2 rounded-lg outline-none focus-visible:ring-[3px]"
    >
      {issue.coverImageUrl ? (
        <IssueCoverArt issue={issue} />
      ) : designedCover ? (
        <div
          aria-hidden
          data-slot="typographic-issue-cover"
          style={communityCoverStyle(magazine.themeAccent)}
          className={cn(
            "border-border flex aspect-[3/4] w-full flex-col gap-2 overflow-hidden rounded-lg border p-3 sm:gap-3 sm:p-4 xl:p-5",
            coverTone(magazine.community.slug, "publication"),
          )}
        >
          <span className="line-clamp-3 border-b border-current/30 pb-1.5 text-[clamp(1.35rem,2.25vw,2.6rem)] leading-[1.05] font-semibold tracking-tight wrap-anywhere">
            {magazine.name}
          </span>
          <span
            data-slot="issue-pattern"
            className={cn(
              "min-h-2 w-full flex-1 border-b border-current/30 [--issue-line:color-mix(in_oklab,currentColor_24%,transparent)]",
              pattern,
            )}
          />
          <span className="line-clamp-3 text-sm leading-snug font-medium wrap-anywhere sm:text-base">
            {issue.title}
          </span>
          <span className="line-clamp-2 font-mono text-xs leading-tight wrap-anywhere tabular-nums">
            {dateline}
          </span>
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="bg-secondary flex aspect-[3/4] w-full flex-col justify-between gap-3 overflow-hidden rounded-lg border p-3 sm:p-5"
        >
          <span className="text-muted-foreground font-mono text-xs">
            {issueNumberText(issue.number)}
          </span>
          <span className="flex flex-col gap-3">
            <span className="line-clamp-3 text-xl leading-tight font-semibold tracking-tight break-words sm:text-2xl">
              {magazine.name}
            </span>
            <span className="line-clamp-3 text-sm leading-snug break-words">
              {issue.title}
            </span>
          </span>
        </div>
      )}
      <span
        className={cn(
          "text-sm font-semibold break-words",
          designedCover && "sr-only",
        )}
      >
        {magazine.name}
      </span>
      <span
        className={cn(
          "text-muted-foreground font-mono text-xs",
          designedCover && "sr-only",
        )}
      >
        {dateline}
      </span>
      <span
        className={cn(
          "text-sm leading-snug break-words underline-offset-4 group-hover:underline",
          designedCover && "sr-only",
        )}
      >
        {issue.title}
      </span>
    </Link>
  );
}
