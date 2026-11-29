import { ArrowLeft } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { cn } from "@/lib/utils";
import { EDITORIAL_CONTROLS } from "../editorial-page";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { LexicalRenderer } from "@/lib/lexical";
import {
  communityMagazineIssuesPath,
  communityMagazinePath,
} from "@/lib/magazines/paths";
import { writerStatusOf } from "@/lib/magazines/review";
import type { ReviewPageData } from "@/server/magazines/article-review";

import {
  MagazineArticleBody,
  MagazineArticleFigure,
} from "../../reading/magazine-article-body";
import { MagazineFontScope } from "../../reading/magazine-font-scope";
import { ReviewActions } from "./review-actions";

/** The existing editorial decision and a reader-styled preview in the community. */
export function ArticleReviewView({
  data,
  communitySlug,
}: {
  data: ReviewPageData;
  communitySlug: string;
}) {
  const t = useTranslations("magazineEditor.review");
  const tWriter = useTranslations("magazineEditor.contributorDesk");
  const tRedesign = useTranslations("redesign.magazine.review");
  const format = useFormatter();
  const { article, magazine } = data;
  const redesign = isOpenCommunitiesEnabled();
  const pending = article.reviewStatus === "pending_review";
  const writerStatus = writerStatusOf(article.reviewStatus);
  const approved = writerStatus === "approved";
  const actions = pending && (
    <ReviewActions
      communitySlug={communitySlug}
      articleId={article.id}
      articleTitle={article.title}
      statusLabel={redesign ? tWriter("status.pending_review") : undefined}
    />
  );

  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-6",
        redesign && "mx-auto w-full max-w-[42rem]",
        redesign && EDITORIAL_CONTROLS,
      )}
    >
      <Button
        variant="ghost"
        size="sm"
        className="self-start whitespace-normal"
        asChild
      >
        <Link href={communityMagazinePath(communitySlug)}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("back")}
        </Link>
      </Button>
      <article
        className={cn(
          "flex w-full max-w-[72ch] min-w-0 flex-col gap-8",
          redesign && "max-w-none gap-5",
        )}
      >
        <header className="flex flex-col gap-3">
          <h1
            className={cn(
              "text-3xl leading-tight font-semibold tracking-tight text-balance break-words sm:text-4xl",
              redesign && "font-community-heading",
            )}
          >
            {article.title}
          </h1>
          <p className="text-muted-foreground text-sm break-words">
            {t.rich(pending ? "byline" : "lastChangedByline", {
              author: article.authorName ?? t("unknownAuthor"),
              dateLabel: format.dateTime(new Date(article.updatedAt), {
                day: "numeric",
                month: "short",
                year: "numeric",
              }),
              date: (chunks) => (
                <time
                  dateTime={article.updatedAt}
                  className="font-mono text-xs"
                >
                  {chunks}
                </time>
              ),
            })}
          </p>
          {!pending && (
            <div className="flex flex-col gap-2 border-y py-3 text-sm">
              <p className="font-medium">
                {redesign && approved
                  ? tRedesign("approvedStatus")
                  : tWriter(`status.${writerStatus}`)}
              </p>
              {redesign && approved && (
                <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <p className="text-muted-foreground">
                    {tRedesign(
                      article.magazineIssueId
                        ? "approvedPlaced"
                        : "approvedNext",
                    )}
                  </p>
                  <Button variant="outline" size="sm" asChild>
                    <Link href={communityMagazineIssuesPath(communitySlug)}>
                      {tRedesign("openIssues")}
                    </Link>
                  </Button>
                </div>
              )}
              {article.reviewNote && !approved && (
                <p className="break-words whitespace-pre-wrap">
                  {article.reviewNote}
                </p>
              )}
            </div>
          )}
        </header>
        {redesign && pending && (
          <div className="bg-background sticky top-(--shell-top-offset) z-10">
            {actions}
          </div>
        )}
        {redesign ? (
          <MagazineFontScope
            font={magazine.font}
            fontPair={magazine.themeFontPair}
            accent={magazine.themeAccent}
          >
            <div className="magazine-editorial-v2 grid min-w-0 gap-6">
              {article.mediaUrl && (
                <MagazineArticleFigure src={article.mediaUrl} editorial />
              )}
              <div className="magazine-article-copy">
                <MagazineArticleBody content={article.content} />
              </div>
            </div>
          </MagazineFontScope>
        ) : (
          <>
            <div className="min-w-0 [overflow-wrap:anywhere] break-words [&_pre]:max-w-full [&_pre]:overflow-x-auto">
              <LexicalRenderer content={article.content} />
            </div>
            {actions}
          </>
        )}
      </article>
    </div>
  );
}
