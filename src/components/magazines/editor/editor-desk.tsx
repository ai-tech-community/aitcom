"use client";

import { ArrowUpRight, Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useId, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { cn } from "@/lib/utils";
import { Link, useRouter } from "@/i18n/navigation";
import {
  MAGAZINE_DESK_ISSUES_ID,
  communityMagazinePath,
  issueBuilderPath,
  issueStatsPath,
  magazineAutoDraftPath,
  magazineArticleEditPath,
  magazineReviewPath,
  magazineSettingsPath,
  magazineTeamPath,
  magazineWritePath,
} from "@/lib/magazines/paths";
import { writerStatusOf } from "@/lib/magazines/review";
import { canIssue, type IssueStatus } from "@/lib/magazines/values";
import type { IssueListRow } from "@/server/magazines/issue-editing";
import { api } from "@/trpc/react";

import { useIssueDateline } from "../reading/issue-dateline";
import { ConfirmDeleteButton } from "./confirm-delete-button";
import { DeskDraftRow } from "./desk-draft-row";
import { DeskStatus } from "./desk-status";
import { DeskList, UpdatedAt } from "./desk-list";
import { readEditorError } from "./editor-errors";
import { SubscriberCountLine } from "./subscriber-count-line";
import { useScheduleTime } from "./use-schedule-time";

const STATUS_VARIANT: Record<IssueStatus, "secondary" | "outline"> = {
  draft: "secondary",
  scheduled: "secondary",
  published: "outline",
};

/** The number the next issue will most likely get, for its working title. */
function nextIssueNumber(issues: IssueListRow[]): number {
  return issues.reduce((max, issue) => Math.max(max, issue.number), 0) + 1;
}

function IssueRow({
  issue,
  slug,
  onDelete,
}: {
  issue: IssueListRow;
  slug: string;
  onDelete: ((issue: IssueListRow) => void) | null;
}) {
  const t = useTranslations("magazineEditor.desk");
  const tStats = useTranslations("magazineEditor.stats");
  const tDesk = useTranslations("redesign.magazine.desk");
  const redesign = isOpenCommunitiesEnabled();
  const displayTime = useScheduleTime();
  const dateline = useIssueDateline({
    number: issue.number,
    publishedAt: issue.publishedAt ?? null,
  });
  const editHref = issueBuilderPath(slug, issue.id);
  const details = (
    <span className="flex flex-wrap items-center gap-2">
      <span className="text-muted-foreground font-mono text-xs">
        {dateline}
      </span>
      <Badge variant={STATUS_VARIANT[issue.status]} className="font-normal">
        {t(`status.${issue.status}`)}
      </Badge>
    </span>
  );
  const schedule = issue.status === "scheduled" && issue.scheduledFor && (
    <time
      dateTime={issue.scheduledFor}
      className="text-muted-foreground text-xs"
    >
      {t.rich("goesOut", {
        time: displayTime(issue.scheduledFor),
        timestamp: (chunks) => <span className="font-mono">{chunks}</span>,
      })}
    </time>
  );
  const remove = onDelete && (
    <ConfirmDeleteButton
      label={t("delete")}
      title={t("deleteIssueTitle", { title: issue.title })}
      description={t("deleteIssueBody")}
      confirmLabel={t("deleteConfirm")}
      cancelLabel={t("cancel")}
      menuLabel={
        redesign ? tDesk("rowActions", { title: issue.title }) : undefined
      }
      onConfirm={() => onDelete(issue)}
    />
  );
  if (redesign && issue.status !== "published") {
    return (
      <DeskDraftRow title={issue.title} editHref={editHref} actions={remove}>
        {details}
        {schedule}
      </DeskDraftRow>
    );
  }
  const statsParts = {
    number: issue.number,
    sr: (chunks: React.ReactNode) => <span className="sr-only">{chunks}</span>,
  };
  if (redesign) {
    return (
      <li className="flex min-w-0 flex-wrap items-center gap-x-3 px-2 py-2">
        <Link
          href={editHref}
          className="hover:bg-secondary/50 flex min-w-0 flex-1 basis-48 flex-col gap-1 py-1.5 underline-offset-4 hover:underline focus-visible:underline"
        >
          {details}
          <span className="text-sm font-medium [overflow-wrap:anywhere]">
            {issue.title}
          </span>
        </Link>
        <Button variant="outline" size="sm" asChild>
          <Link href={issueStatsPath(slug, issue.id)}>
            {tDesk.rich("statsLink", statsParts)}
          </Link>
        </Button>
      </li>
    );
  }

  return (
    <li>
      <Link
        href={editHref}
        className="hover:bg-secondary/50 flex min-w-0 flex-col gap-1 px-3 py-2.5 transition-colors"
      >
        {details}
        <span className="text-sm font-medium break-words">{issue.title}</span>
        {schedule}
      </Link>
      {remove && <div className="px-3 pb-2">{remove}</div>}
      {issue.status === "published" && (
        <Button variant="ghost" size="sm" className="mb-2 ml-3" asChild>
          <Link href={issueStatsPath(slug, issue.id)}>
            {tStats.rich("linkFor", statsParts)}
          </Link>
        </Button>
      )}
    </li>
  );
}

/**
 * The editor desk on the community Magazine tab (editors only): start a new
 * issue (it opens in the issue builder), write an article, open the
 * settings (with manage); then articles waiting for review, the magazine's
 * issues, articles ready for an issue, and the editor's own drafts.
 * Desk actions use ink, outline or ghost to preserve the tab's accent.
 */
export function EditorDesk({
  slug,
  canManage,
}: {
  slug: string;
  canManage: boolean;
}) {
  const t = useTranslations("magazineEditor.desk");
  const redesign = isOpenCommunitiesEnabled();
  const tRedesign = useTranslations("redesign.magazine");
  const tDesk = useTranslations("redesign.magazine.desk");
  const tAutoDraft = useTranslations("magazineEditor.autoDraft");
  const tWriter = useTranslations("magazineEditor.contributorDesk");
  const format = useFormatter();
  const tErrors = useTranslations("magazineEditor.errors");
  const router = useRouter();
  const labelId = useId();
  const DeskNavigation = redesign ? "nav" : "div";
  const [createError, setCreateError] = useState<string | null>(null);

  const waiting = api.magazines.reviewQueue.useQuery({ slug });
  const issues = api.magazines.listIssues.useQuery({ slug });
  const ready = api.magazines.availableArticles.useQuery({ slug });
  const drafts = api.magazines.myDraftArticles.useQuery({ slug });

  const utils = api.useUtils();
  const deleteIssue = api.magazines.deleteDraftIssue.useMutation({
    onSuccess: () => {
      void utils.magazines.listIssues.invalidate({ slug });
    },
    onError: (error) => setCreateError(tErrors(readEditorError(error).key)),
  });
  const deleteArticle = api.articles.delete.useMutation({
    onSuccess: () => {
      void utils.magazines.availableArticles.invalidate({ slug });
      void utils.magazines.myDraftArticles.invalidate({ slug });
      void utils.magazines.pickerCandidates.invalidate({ slug });
    },
    onError: (error) => setCreateError(tErrors(readEditorError(error).key)),
  });
  const createIssue = api.magazines.createIssue.useMutation({
    onSuccess: ({ id }) => router.push(issueBuilderPath(slug, id)),
    onError: (error) => setCreateError(tErrors(readEditorError(error).key)),
  });

  const startIssue = () => {
    if (!issues.data) return;
    setCreateError(null);
    createIssue.mutate({
      slug,
      title: t("newIssueTitle", { number: nextIssueNumber(issues.data) }),
    });
  };

  const waitingRows = waiting.data ?? [];
  const issueRows = issues.data ?? [];
  const readyRows = ready.data ?? [];
  const draftRows = drafts.data ?? [];
  const scheduledCount = issues.data?.filter(
    (issue) => issue.status === "scheduled",
  ).length;
  const removeArticle = (article: { id: number; title: string }) => (
    <ConfirmDeleteButton
      label={t("delete")}
      title={t("deleteArticleTitle", { title: article.title })}
      description={t("deleteArticleBody")}
      confirmLabel={t("deleteConfirm")}
      cancelLabel={t("cancel")}
      pending={deleteArticle.isPending}
      menuLabel={
        redesign ? tDesk("rowActions", { title: article.title }) : undefined
      }
      onConfirm={() => deleteArticle.mutate({ id: article.id })}
    />
  );

  return (
    <section
      aria-labelledby={labelId}
      className={cn(
        "flex min-w-0 flex-col gap-6",
        redesign
          ? "[&_[data-slot=button]]:min-h-11 sm:[&_[data-slot=button]]:min-h-8"
          : "bg-card text-card-foreground rounded-xl border p-4 @xl:p-6",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="grid min-w-0 gap-1">
          <h2
            id={labelId}
            className={cn(
              "text-xl font-semibold tracking-tight",
              redesign && "font-community-heading @xl:text-2xl",
            )}
          >
            {t("label")}
          </h2>
          <SubscriberCountLine slug={slug} />
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ink"
            size="sm"
            onClick={startIssue}
            disabled={!issues.data || createIssue.isPending}
          >
            {redesign && <Plus aria-hidden="true" />}
            {t("newIssue")}
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href={magazineWritePath(slug)}>{t("write")}</Link>
          </Button>
        </div>
      </div>
      <DeskNavigation
        aria-label={redesign ? t("label") : undefined}
        className="flex flex-wrap items-center gap-1 border-y py-2"
      >
        {redesign && (
          <Button variant="secondary" size="sm" asChild>
            <Link
              href={communityMagazinePath(slug)}
              aria-current="page"
              className="text-foreground font-semibold underline decoration-2 underline-offset-4"
            >
              {tDesk("current")}
            </Link>
          </Button>
        )}
        <Button variant="ghost" size="sm" asChild>
          <Link href={magazineAutoDraftPath(slug)}>{tAutoDraft("title")}</Link>
        </Button>
        {canManage && (
          <>
            <Button variant="ghost" size="sm" asChild>
              <Link href={magazineTeamPath(slug)}>{t("team")}</Link>
            </Button>
            <Button variant="ghost" size="sm" asChild>
              <Link href={magazineSettingsPath(slug)}>{t("settings")}</Link>
            </Button>
          </>
        )}
      </DeskNavigation>
      {createError && (
        <p role="alert" className="text-destructive text-sm">
          {createError}
        </p>
      )}

      <div
        className={cn(
          "grid gap-8 @3xl:grid-cols-2",
          redesign &&
            "@3xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] @3xl:grid-rows-[auto_auto_1fr]",
        )}
      >
        <DeskList
          label={t("waiting")}
          lead={
            redesign && waitingRows.length > 0
              ? tRedesign("reviewLead")
              : undefined
          }
          count={redesign ? waiting.data?.length : undefined}
          query={waiting}
          empty={waitingRows.length === 0 ? t("waitingEmpty") : null}
        >
          {waitingRows.map((article) => (
            <li key={article.id}>
              <Link
                href={magazineReviewPath(slug, article.slug)}
                className={cn(
                  "hover:bg-secondary/50 flex min-w-0 flex-col gap-1 px-3 py-2.5 transition-colors",
                  redesign && "px-2 py-3 motion-reduce:transition-none",
                )}
              >
                <span
                  className={cn(
                    "text-sm font-medium break-words",
                    redesign &&
                      "flex items-start justify-between gap-2 text-base",
                  )}
                >
                  {article.title}
                  {redesign && (
                    <ArrowUpRight
                      aria-hidden="true"
                      className="size-4 shrink-0"
                    />
                  )}
                </span>
                {article.authorName && (
                  <span className="text-muted-foreground text-xs">
                    {t("byAuthor", { name: article.authorName })}
                  </span>
                )}
                <time
                  dateTime={article.sentAt}
                  className="text-muted-foreground font-mono text-xs"
                >
                  {t("sentOn", {
                    date: format.dateTime(new Date(article.sentAt), {
                      day: "numeric",
                      month: "short",
                    }),
                  })}
                </time>
              </Link>
            </li>
          ))}
        </DeskList>
        <DeskList
          id={redesign ? MAGAZINE_DESK_ISSUES_ID : undefined}
          label={t("issues")}
          className={
            redesign
              ? "@3xl:col-start-2 @3xl:row-span-3 @3xl:row-start-1"
              : undefined
          }
          lead={
            redesign && scheduledCount !== undefined
              ? tDesk("scheduledCount", { count: scheduledCount })
              : undefined
          }
          query={issues}
          empty={issueRows.length === 0 ? t("issuesEmpty") : null}
        >
          {issueRows.map((issue) => (
            <IssueRow
              key={issue.id}
              issue={issue}
              slug={slug}
              onDelete={
                canIssue(issue.status, "delete")
                  ? (row) => deleteIssue.mutate({ slug, issueId: row.id })
                  : null
              }
            />
          ))}
        </DeskList>

        <DeskList
          label={t("ready")}
          lead={
            redesign && readyRows.length > 0
              ? tRedesign("next.approved")
              : undefined
          }
          query={ready}
          empty={readyRows.length === 0 ? t("readyEmpty") : null}
        >
          {readyRows.map((article) => {
            const content = (
              <>
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="text-sm font-medium break-words">
                    {article.title}
                  </span>
                  {article.authorName && (
                    <span className="text-muted-foreground text-xs">
                      {t("byAuthor", { name: article.authorName })}
                    </span>
                  )}
                </span>
                <UpdatedAt value={article.updatedAt} />
              </>
            );
            // The writer can still reopen a ready article to fix it; other
            // editors see it listed (the edit page only opens for its author).
            if (redesign) {
              return (
                <DeskDraftRow
                  key={article.id}
                  title={article.title}
                  editHref={
                    article.editableByViewer
                      ? magazineArticleEditPath(slug, article.slug)
                      : undefined
                  }
                  actions={removeArticle(article)}
                >
                  {article.authorName && (
                    <span className="text-muted-foreground text-xs">
                      {t("byAuthor", { name: article.authorName })}
                    </span>
                  )}
                  <UpdatedAt value={article.updatedAt} />
                </DeskDraftRow>
              );
            }
            return (
              <li key={article.id}>
                {article.editableByViewer ? (
                  <Link
                    href={magazineArticleEditPath(slug, article.slug)}
                    className="hover:bg-secondary/50 flex items-start justify-between gap-3 px-3 py-2.5 transition-colors"
                  >
                    {content}
                  </Link>
                ) : (
                  <div className="flex items-start justify-between gap-3 px-3 py-2.5">
                    {content}
                  </div>
                )}
                <div className="px-3 pb-2">{removeArticle(article)}</div>
              </li>
            );
          })}
        </DeskList>

        <DeskList
          label={t("drafts")}
          query={drafts}
          empty={draftRows.length === 0 ? t("draftsEmpty") : null}
        >
          {draftRows.map((article) => {
            const status = writerStatusOf(article.reviewStatus);
            const statusLabel = t(`reviewStatus.${status}`);
            const editHref = magazineArticleEditPath(slug, article.slug);
            if (redesign) {
              return (
                <DeskDraftRow
                  key={article.id}
                  title={article.title}
                  editHref={editHref}
                  actions={removeArticle(article)}
                  note={
                    article.reviewNote && (
                      <p className="text-muted-foreground break-words whitespace-pre-wrap">
                        <span className="text-foreground font-medium">
                          {tWriter("editorNote")}
                        </span>{" "}
                        {article.reviewNote}
                      </p>
                    )
                  }
                >
                  <DeskStatus status={status} label={statusLabel} />
                  <UpdatedAt value={article.updatedAt} />
                </DeskDraftRow>
              );
            }
            return (
              <li key={article.id}>
                <Link
                  href={editHref}
                  className="hover:bg-secondary/50 flex items-start justify-between gap-3 px-3 py-2.5 transition-colors"
                >
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="text-sm font-medium break-words">
                      {article.title}
                    </span>
                    <span className="text-muted-foreground text-xs">
                      {statusLabel}
                    </span>
                  </span>
                  <UpdatedAt value={article.updatedAt} />
                </Link>
                <div className="px-3 pb-2">{removeArticle(article)}</div>
              </li>
            );
          })}
        </DeskList>
      </div>
    </section>
  );
}
