"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

import { Button } from "@/components/ui/button";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import {
  magazineArticleEditPath,
  magazineWritePath,
} from "@/lib/magazines/paths";
import { mayWriterChange, writerStatusOf } from "@/lib/magazines/review";
import { api } from "@/trpc/react";

import { ConfirmDeleteButton } from "./confirm-delete-button";
import { DeskDraftRow } from "./desk-draft-row";
import { DeskStatus } from "./desk-status";
import { DeskList, UpdatedAt } from "./desk-list";
import { readEditorError } from "./editor-errors";
import { SubscriberCountLine } from "./subscriber-count-line";

/** The writer's unpublished articles stay here until their issue comes out. */
export function ContributorDesk({ slug }: { slug: string }) {
  const t = useTranslations("magazineEditor.contributorDesk");
  const redesign = isOpenCommunitiesEnabled();
  const tDesk = useTranslations("magazineEditor.desk");
  const tRedesign = useTranslations("redesign.magazine.desk");
  const tErrors = useTranslations("magazineEditor.errors");
  const labelId = useId();
  const [error, setError] = useState<string | null>(null);
  const utils = api.useUtils();
  const articles = api.magazines.myMagazineArticles.useQuery({ slug });
  const remove = api.articles.delete.useMutation({
    onSuccess: () => {
      void utils.magazines.myMagazineArticles.invalidate({ slug });
    },
    onError: (cause) => setError(tErrors(readEditorError(cause).key)),
  });
  const rows = articles.data ?? [];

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
      <div className="flex flex-wrap items-center justify-between gap-3">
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
        <Button variant="ink" size="sm" asChild>
          <Link href={magazineWritePath(slug)}>
            {redesign && <Plus aria-hidden="true" />}
            {t("write")}
          </Link>
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      <DeskList
        label={t("articles")}
        lead={
          redesign && articles.data
            ? tRedesign("reviewCount", {
                count: rows.filter(
                  ({ reviewStatus }) => reviewStatus === "pending_review",
                ).length,
              })
            : undefined
        }
        query={articles}
        empty={rows.length === 0 ? t("articlesEmpty") : null}
      >
        {rows.map((article) => {
          const status = writerStatusOf(article.reviewStatus);
          const editable = mayWriterChange(false, article);
          const editHref = magazineArticleEditPath(slug, article.slug);
          const deleteAction = editable && (
            <ConfirmDeleteButton
              label={tDesk("delete")}
              title={tDesk("deleteArticleTitle", { title: article.title })}
              description={tDesk("deleteArticleBody")}
              confirmLabel={tDesk("deleteConfirm")}
              cancelLabel={tDesk("cancel")}
              pending={remove.isPending}
              menuLabel={
                redesign
                  ? tRedesign("rowActions", { title: article.title })
                  : undefined
              }
              onConfirm={() => remove.mutate({ id: article.id })}
            />
          );
          const note = article.reviewNote && (
            <div
              className={cn(
                "flex flex-col gap-1 text-sm",
                !redesign && "px-3 pb-3",
              )}
            >
              <p className="font-medium">{t("editorNote")}</p>
              <p className="text-muted-foreground break-words whitespace-pre-wrap">
                {article.reviewNote}
              </p>
            </div>
          );
          if (redesign) {
            return (
              <DeskDraftRow
                key={article.id}
                title={article.title}
                editHref={editable ? editHref : undefined}
                actions={deleteAction}
                note={note}
              >
                <DeskStatus status={status} label={t(`status.${status}`)} />
                <UpdatedAt value={article.updatedAt} />
              </DeskDraftRow>
            );
          }
          const content = (
            <>
              <span className="text-sm font-medium break-words">
                {article.title}
              </span>
              <span className="text-muted-foreground text-xs">
                {t(`status.${status}`)}
              </span>
              <UpdatedAt value={article.updatedAt} />
            </>
          );
          return (
            <li key={article.id}>
              {editable ? (
                <Link
                  href={editHref}
                  className="hover:bg-secondary/50 flex min-w-0 flex-col gap-1 px-3 py-2.5 transition-colors"
                >
                  {content}
                </Link>
              ) : (
                <div className="flex min-w-0 flex-col gap-1 px-3 py-2.5">
                  {content}
                </div>
              )}
              {deleteAction && <div className="px-3 pb-2">{deleteAction}</div>}
              {note}
            </li>
          );
        })}
      </DeskList>
    </section>
  );
}
