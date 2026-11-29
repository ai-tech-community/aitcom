import { useFormatter, useLocale, useTranslations } from "next-intl";
import { useId, type ComponentProps, type ReactNode } from "react";

import { ArticleComments } from "@/components/blog/article-comments";
import { BlogToc } from "@/components/blog/blog-toc";
import { ShareActions } from "@/components/share/share-actions";
import { JsonLd } from "@/components/json-ld";
import { SectionLabel } from "@/components/ui/section-label";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { estimateReadingTime, extractHeadings } from "@/lib/lexical";
import { seesEditorLayer } from "@/lib/magazines/access";
import {
  isMagazineArticleIndexable,
  isMagazineArticleOut,
} from "@/lib/magazines/indexing";
import {
  issuePath,
  magazineArticlePath,
  magazinePath,
} from "@/lib/magazines/paths";
import { absoluteLocaleUrl } from "@/lib/metadata";
import type { MagazineArticlePageData } from "@/server/magazines/reading";

import { IssueItem } from "../items/registry";
import {
  MagazineArticleBody,
  MagazineArticleFigure,
} from "./magazine-article-body";
import { MagazineShell } from "./magazine-shell";
import { MagazineJoinPrompt } from "./magazine-join-prompt";
import { ReadTracker } from "./read-tracker";
import { SubscribeButton } from "./subscribe-button";
import { issueNumberText } from "./issue-dateline";

/** The comments a page hands the shared thread, as the blog does. */
export type MagazineArticleComments = ComponentProps<
  typeof ArticleComments
>["initialComments"];

/** A contents list is worth showing from this many headings (as on the blog). */
const MIN_TOC_HEADINGS = 2;

const NEXT_IN_ISSUE_LABEL = "next-in-issue-label";

/**
 * `Article` structured data, part of its issue and magazine. Only for an
 * article search engines may index (resolver outsider reach, Decision 9).
 */
function ArticleJsonLd({
  data,
  locale,
}: {
  data: MagazineArticlePageData;
  locale: string;
}) {
  const { magazine, issue, article } = data;
  let isAccessibleForFree: boolean;
  switch (data.mode) {
    case "full":
      isAccessibleForFree = issue.outsiderReach === "full";
      break;
    case "teaser":
      isAccessibleForFree = false;
      break;
  }
  return (
    <JsonLd
      data={{
        "@type": "Article",
        headline: article.title,
        isAccessibleForFree,
        url: absoluteLocaleUrl(
          locale,
          magazineArticlePath(magazine, issue, article),
        ),
        ...(article.publishedAt ? { datePublished: article.publishedAt } : {}),
        dateModified: article.updatedAt,
        ...(article.mediaUrl ? { image: article.mediaUrl } : {}),
        ...(article.authorName
          ? { author: { "@type": "Person", name: article.authorName } }
          : {}),
        isPartOf: {
          "@type": "PublicationIssue",
          issueNumber: issue.number,
          name: issue.title,
          url: absoluteLocaleUrl(locale, issuePath(magazine, issue)),
          isPartOf: {
            "@type": "Periodical",
            name: magazine.name,
            url: absoluteLocaleUrl(locale, magazinePath(magazine)),
          },
        },
      }}
    />
  );
}

/** "Agents Weekly › Issue 04": where the article sits, both linked. */
function ContextLine({ data }: { data: MagazineArticlePageData }) {
  const t = useTranslations("magazines");
  const { magazine, issue } = data;
  return (
    <nav aria-label={t("article.context")}>
      <ol className="text-muted-foreground flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
        <li>
          <Link
            href={magazinePath(magazine)}
            className="hover:text-foreground font-medium underline-offset-4 hover:underline"
          >
            {magazine.name}
          </Link>
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true">›</span>
          <Link
            href={issuePath(magazine, issue)}
            className="hover:text-foreground underline-offset-4 hover:underline"
          >
            {t("issue.number", { number: issueNumberText(issue.number) })}
          </Link>
        </li>
      </ol>
    </nav>
  );
}

/** Author in words; reading time and date in mono (Mono-Is-Machine). */
function Byline({
  data,
  readingMinutes,
}: {
  data: MagazineArticlePageData;
  readingMinutes: number;
}) {
  const t = useTranslations("magazines.article");
  const format = useFormatter();
  const { article } = data;
  const parts = [
    article.authorName ? (
      <span key="author">{t("byAuthor", { name: article.authorName })}</span>
    ) : null,
    <span key="time" className="font-mono text-xs">
      {t("readingTime", { minutes: readingMinutes })}
    </span>,
    article.publishedAt ? (
      <time
        key="date"
        dateTime={article.publishedAt}
        className="font-mono text-xs"
      >
        {format.dateTime(new Date(article.publishedAt), {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}
      </time>
    ) : null,
  ].filter((part) => part !== null);

  return (
    <p className="text-muted-foreground flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm">
      {parts.flatMap((part, i) =>
        i === 0
          ? [part]
          : [
              <span key={`sep-${i}`} aria-hidden="true">
                ·
              </span>,
              part,
            ],
      )}
    </p>
  );
}

/** The next article in the issue, or the way back to the issue after the last. */
function NextInIssue({
  data,
  editorial,
}: {
  data: MagazineArticlePageData;
  editorial: boolean;
}) {
  const t = useTranslations("magazines.article");
  const { magazine, issue, nextInIssue } = data;
  return (
    <section
      aria-labelledby={NEXT_IN_ISSUE_LABEL}
      className={cn(
        "@container flex flex-col gap-4",
        editorial && "magazine-next-in-issue",
      )}
    >
      {editorial ? (
        <h2 id={NEXT_IN_ISSUE_LABEL} className="magazine-next-heading">
          {t("nextInIssue")}
        </h2>
      ) : (
        <SectionLabel id={NEXT_IN_ISSUE_LABEL}>{t("nextInIssue")}</SectionLabel>
      )}
      {nextInIssue ? (
        <IssueItem
          view={nextInIssue}
          size="related"
          teaser={null}
          href={(slug) => magazineArticlePath(magazine, issue, { slug })}
        />
      ) : (
        <p className="text-muted-foreground text-sm">
          {t("lastInIssue")}{" "}
          <Link
            href={issuePath(magazine, issue)}
            className="text-foreground font-medium underline-offset-4 hover:underline"
          >
            {t("backToIssue")}
          </Link>
        </p>
      )}
    </section>
  );
}

/**
 * The magazine article long-read (DESIGN.md frame exception for the issue
 * reading view): the wide frame, with the text at a reading measure and the
 * headings' contents list beside it from `lg`. Readers reach this page only
 * for a published article in a published issue they may read; editors also
 * preview drafts, with a note and without the comment thread.
 */
export function MagazineArticle({
  data,
  comments,
  currentUserId,
  url,
}: {
  data: MagazineArticlePageData;
  comments: MagazineArticleComments;
  currentUserId?: string;
  url: string;
}) {
  const t = useTranslations("magazines.article");
  const locale = useLocale();
  const redesign = isOpenCommunitiesEnabled();
  const articleActionsLabel = useTranslations("redesign.magazine.article");
  const { access, issue, article, magazine } = data;
  const subscription = (
    <SubscribeButton
      magazineSlug={magazine.slug}
      magazineName={magazine.name}
      issueId={issue.id}
    />
  );
  const titleId = useId();
  const readersSeeIt = isMagazineArticleOut(issue, article);
  let headings: ReturnType<typeof extractHeadings>;
  let readingMinutes: number;
  let body: ReactNode;
  let showComments: boolean;
  switch (data.mode) {
    case "full":
      headings = extractHeadings(data.article.content);
      readingMinutes = estimateReadingTime(data.article.content);
      body = <MagazineArticleBody content={data.article.content} />;
      showComments = readersSeeIt;
      break;
    case "teaser":
      headings = [];
      readingMinutes = data.article.readingMinutes;
      body = (
        <div className="magazine-article-body">
          <div className="flex flex-col gap-6">
            {data.article.opening && (
              <p className="leading-relaxed">{data.article.opening}</p>
            )}
            <p className="text-muted-foreground text-sm">{t("teaserNote")}</p>
            <MagazineJoinPrompt
              variant="panel"
              community={data.community}
              source={{
                via: "magazine",
                magazineId: data.magazine.id,
                issueId: issue.id,
              }}
              focusTargetId={titleId}
            />
            <Link
              href={issuePath(data.magazine, issue)}
              className="self-start text-sm font-medium underline-offset-4 hover:underline"
            >
              {t("backToIssue")}
            </Link>
          </div>
        </div>
      );
      showComments = false;
      break;
  }
  const toc = headings.length >= MIN_TOC_HEADINGS && (
    <BlogToc headings={headings} label={t("contents")} />
  );

  return (
    <MagazineShell
      magazine={data.magazine}
      community={data.community}
      issue={issue}
    >
      <div
        className={cn(
          "magazine-page magazine-longread",
          redesign && "magazine-editorial-v2",
        )}
      >
        {isMagazineArticleIndexable(issue, article, data.magazine) && (
          <ArticleJsonLd data={data} locale={locale} />
        )}
        <article className="min-w-0">
          {seesEditorLayer(access) && !readersSeeIt && (
            <p className="bg-secondary/60 text-muted-foreground rounded-lg border px-4 py-2.5 text-sm">
              {t("draftNotice")}
            </p>
          )}
          <header className="magazine-article-header">
            <ContextLine data={data} />
            <h1
              id={titleId}
              tabIndex={-1}
              className="magazine-article-title magazine-display text-4xl leading-[1.05] font-medium tracking-tight text-balance break-words sm:text-6xl"
            >
              {article.title}
            </h1>
            <Byline data={data} readingMinutes={readingMinutes} />
          </header>
          {article.mediaUrl && (
            <MagazineArticleFigure
              src={article.mediaUrl}
              editorial={redesign}
            />
          )}
          <div
            className={cn(
              "magazine-article-columns",
              redesign && toc && "magazine-article-with-contents",
            )}
          >
            {redesign && toc}
            <div className="magazine-article-copy">
              {body}
              <ReadTracker
                key={article.id}
                issueId={issue.id}
                articleId={article.id}
                enabled={!seesEditorLayer(access)}
                trackEnd={data.mode === "full"}
              />
              {redesign && <NextInIssue data={data} editorial />}
              <ShareActions
                url={url}
                title={article.title}
                social={issue.outsiderReach !== "none"}
                editorial={
                  redesign
                    ? {
                        label: articleActionsLabel("actions"),
                        subscription,
                      }
                    : undefined
                }
              />
              {!redesign && subscription}
              {!redesign && <NextInIssue data={data} editorial={false} />}
              {showComments && (
                <ArticleComments
                  articleId={article.id}
                  initialComments={comments}
                  currentUserId={currentUserId}
                  editorial={redesign}
                />
              )}
            </div>
            {!redesign && toc}
          </div>
        </article>
      </div>
    </MagazineShell>
  );
}
