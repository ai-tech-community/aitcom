import { useId } from "react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import type { EditorItemView } from "@/lib/magazines/item-views";
import { SectionLabel } from "@/components/ui/section-label";
import { cn } from "@/lib/utils";

import { itemTitle } from "../items/registry";
import type { ArticleHref } from "../items/types";
import { EDITOR_NOTE_ANCHOR, itemAnchorId } from "./anchors";
import { EditorialImage } from "./editorial-image";

function ordinal(n: number): string {
  return String(n).padStart(2, "0");
}

function itemThumbnail(view: EditorItemView): string | null {
  if ("unavailable" in view) return null;
  switch (view.kind) {
    case "article":
      // An empty URL is no picture.
      if (view.article.imageUrl) return view.article.imageUrl;
      return null;
    case "galleryItem":
      // Signed for this request only; EditorialImage skips the optimizer.
      return view.thumbnailUrl;
    default:
      return null;
  }
}

function ContentsEntry({
  href,
  number,
  editorial,
  thumbnail,
  children,
  byline,
  summary,
}: {
  href: string;
  number?: string;
  editorial: boolean;
  thumbnail: string | null;
  children: React.ReactNode;
  byline?: string | null;
  summary?: string | null;
}) {
  const summaryId = useId();
  return (
    <li className="border-border border-b last:border-b-0">
      <Link
        href={href}
        aria-describedby={summary ? summaryId : undefined}
        className={cn(
          "hover:text-foreground flex items-center gap-3 py-2.5 text-sm leading-snug underline-offset-4 hover:underline",
          editorial && "min-h-11",
          summary && "pb-0",
        )}
      >
        {thumbnail ? (
          <span className="bg-secondary relative block h-14 w-10 shrink-0 overflow-hidden">
            <EditorialImage
              src={thumbnail}
              alt=""
              fill
              sizes="40px"
              className="object-cover"
            />
          </span>
        ) : number !== undefined ? (
          <span
            aria-hidden="true"
            className="text-muted-foreground w-10 shrink-0 pt-px text-center font-mono text-xs"
          >
            {number}
          </span>
        ) : null}
        <span
          className={cn(
            "min-w-0 break-words",
            editorial && "col-start-2 w-0 flex-1",
          )}
        >
          {editorial ? (
            <span dir="auto" className="block font-medium">
              {children}
            </span>
          ) : (
            children
          )}
          {byline && (
            <>
              {" "}
              <span className="text-muted-foreground block text-xs leading-normal">
                {byline}
              </span>
            </>
          )}
        </span>
      </Link>
      {summary && (
        <p
          id={summaryId}
          dir="auto"
          className="text-muted-foreground ms-[3.25rem] mb-2.5 line-clamp-2 text-sm leading-normal"
        >
          {summary}
        </p>
      )}
    </li>
  );
}

function contentsDetails(view: EditorItemView) {
  if ("unavailable" in view) return null;
  const trimmedIntro = view.intro?.trim();
  const intro = trimmedIntro?.length ? trimmedIntro : null;
  switch (view.kind) {
    case "article":
      return {
        author: view.article.authorName,
        summary: view.article.excerpt || intro,
      };
    case "forumThread":
      return { author: view.thread.authorName, summary: intro };
    case "launchpadProject":
      return {
        author: view.project.authorName,
        summary: intro ?? view.project.pitch,
      };
    case "galleryItem":
      return { author: view.uploader.name, summary: intro };
    case "storyline":
      return { summary: intro ?? view.storyline.overview };
    case "newsItem":
      return { summary: intro ?? view.news.summary };
    default:
      return { summary: intro };
  }
}

/**
 * The issue's table of contents: "From the editor" (when there is a note),
 * then every item in issue order, with the reading time and item count.
 * With nothing to read it says so, in words that are true both for an empty
 * issue and for one whose items this reader cannot open, without saying
 * which; an item count of zero is never shown.
 */
export function IssueContents({
  items,
  hasEditorNote,
  readingMinutes,
  articleHref,
  editorial = false,
}: {
  items: EditorItemView[];
  hasEditorNote: boolean;
  readingMinutes?: number;
  articleHref: ArticleHref;
  editorial?: boolean;
}) {
  const t = useTranslations("magazines");
  // Root-level, for item titles that are messages.
  const translate = useTranslations();
  const rows = [
    ...(hasEditorNote
      ? [
          {
            key: EDITOR_NOTE_ANCHOR,
            href: `#${EDITOR_NOTE_ANCHOR}`,
            title: t("issue.fromTheEditor"),
            thumbnail: null,
            details: null,
          },
        ]
      : []),
    ...items.map((view) => ({
      key: view.itemId,
      href:
        !("unavailable" in view) && view.kind === "article"
          ? articleHref(view.article.slug)
          : `#${itemAnchorId(view.itemId)}`,
      title:
        itemTitle(view, translate) ??
        ("unavailable" in view
          ? t("item.unavailable")
          : t("item.untitledEditorial")),
      thumbnail: itemThumbnail(view),
      details: editorial ? contentsDetails(view) : null,
    })),
  ];
  const count = items.length;
  const metadata = rows.length > 0 && (
    <p className="text-muted-foreground font-mono text-xs">
      {readingMinutes !== undefined &&
        t("issue.readingTime", { minutes: readingMinutes })}
      {count > 0 && readingMinutes !== undefined && (
        <span aria-hidden="true"> · </span>
      )}
      {count > 0 &&
        (editorial ? (
          <span>{t("issue.contentsCount", { count })}</span>
        ) : (
          t("issue.contentsCount", { count })
        ))}
    </p>
  );
  return (
    <nav aria-label={t("issue.contents")} className="flex flex-col gap-2">
      {editorial ? (
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b pb-2">
          <SectionLabel as="p" bordered={false}>
            {t("issue.contents")}
          </SectionLabel>
          {metadata}
        </div>
      ) : (
        <SectionLabel as="p">{t("issue.contents")}</SectionLabel>
      )}
      {rows.length > 0 && (
        <ol>
          {rows.map(({ key, href, title, thumbnail, details }, index) => (
            <ContentsEntry
              key={key}
              href={href}
              editorial={editorial}
              number={
                editorial && key === EDITOR_NOTE_ANCHOR
                  ? undefined
                  : ordinal(index + Number(!hasEditorNote))
              }
              thumbnail={thumbnail}
              byline={
                details?.author && t("item.byAuthor", { name: details.author })
              }
              summary={
                details?.summary?.trim() !== title.trim()
                  ? details?.summary
                  : null
              }
            >
              {title}
            </ContentsEntry>
          ))}
        </ol>
      )}
      {!editorial && (readingMinutes !== undefined || count > 0) && metadata}
      {rows.length === 0 && (
        <p className="text-muted-foreground text-sm">{t("issue.noItems")}</p>
      )}
    </nav>
  );
}
