import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { LexicalRenderer } from "@/lib/lexical";
import { cn } from "@/lib/utils";
import { MagazineArtwork } from "./magazine-artwork";
import { magazinePath } from "@/lib/magazines/paths";
import { EDITOR_NOTE_ANCHOR } from "./anchors";
import { hasEditorNote, type IssueHeroIssue } from "./issue-hero";
import { CoverEdition } from "./cover-edition";

/** The real cover and issue text, composed as the opening of a publication. */
export function IssueEditorialHero({
  issue,
  titleId,
  titleAs: Title = "h1",
  afterCover,
  artworkFallback = false,
}: {
  issue: IssueHeroIssue;
  titleId?: string;
  titleAs?: "h1" | "h2";
  afterCover?: ReactNode;
  artworkFallback?: boolean;
}) {
  const t = useTranslations("magazines.issue");
  const format = useFormatter();
  const coverUrl = artworkFallback
    ? issue.coverImageUrl?.trim()
    : issue.coverImageUrl;
  return (
    <header className="magazine-issue-hero">
      <div className="magazine-dateline">
        <span
          className={artworkFallback ? "magazine-dateline-edition" : undefined}
        >
          <CoverEdition number={issue.number} />
        </span>
        <span>{t("byCommunity", { community: issue.community.name })}</span>
        {issue.publishedAt && (
          <time dateTime={issue.publishedAt}>
            {t("published", {
              date: format.dateTime(new Date(issue.publishedAt), {
                day: "numeric",
                month: "long",
                year: "numeric",
              }),
            })}
          </time>
        )}
      </div>
      <div
        className={cn(
          "magazine-cover",
          artworkFallback && "magazine-cover-letterpress",
          coverUrl && !artworkFallback
            ? "magazine-cover-image"
            : "magazine-cover-typeset",
        )}
      >
        {coverUrl &&
          (artworkFallback ? (
            <MagazineArtwork src={coverUrl} alt="" priority />
          ) : (
            // An editor may use a cover on any image host.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={coverUrl} alt="" fetchPriority="high" />
          ))}
        <Link
          href={magazinePath(issue.magazine)}
          className="magazine-masthead magazine-display"
        >
          {issue.magazine.name}
        </Link>
        <Title
          id={titleId}
          tabIndex={titleId ? -1 : undefined}
          className="magazine-cover-title magazine-display"
        >
          {issue.title}
        </Title>
        {artworkFallback && (
          <p className="magazine-cover-edition font-mono text-xs">
            <CoverEdition number={issue.number} />
          </p>
        )}
      </div>
      {afterCover}
      {hasEditorNote(issue.editorNote) && (
        <section
          id={EDITOR_NOTE_ANCHOR}
          aria-labelledby={`${EDITOR_NOTE_ANCHOR}-label`}
          className="magazine-editor-note"
        >
          <h2 id={`${EDITOR_NOTE_ANCHOR}-label`} className="magazine-display">
            {t("fromTheEditor")}
          </h2>
          <div>
            <LexicalRenderer content={issue.editorNote} />
            {issue.signedBy && (
              <p className="magazine-signature">
                {t("signature", { name: issue.signedBy })}
              </p>
            )}
          </div>
        </section>
      )}
    </header>
  );
}
