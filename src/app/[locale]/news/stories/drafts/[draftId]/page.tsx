import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { HubExtrasFrame } from "@/components/hub-extras/hub-extras-frame";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";

import { AgentDraftReview } from "@/components/news/agent-draft-review";
import { StorylineDraftReviewActions } from "@/components/news/storyline-draft-review-actions";
import { Link } from "@/i18n/navigation";
import { loadDraftReview } from "@/server/agent/approval-queue";
import { db } from "@/server/db";
import {
  storylineDraftReviewPath,
  storylineDraftViewerRole,
  STORYLINE_DRAFT_QUEUE_PATH,
} from "@/lib/news/storyline-draft-review";
import { getSession } from "@/server/better-auth/server";
import { isNewsStaff } from "@/server/news/staff";
import { readStorylineDraft } from "@/server/news/storyline-drafts";

export const metadata: Metadata = {
  title: "Review storyline draft",
  robots: { index: false, follow: false },
};

export default async function StorylineDraftReviewPage({
  params,
}: {
  params: Promise<{ draftId: string }>;
}) {
  const { draftId } = await params;
  const locale = await getLocale();
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(
      `/${locale}/auth/signin?redirect=/${locale}${storylineDraftReviewPath(draftId)}`,
    );
  }
  const kindReview = await loadDraftReview(db, draftId, {
    id: session.user.id,
    newsStaff: await isNewsStaff(session.user.email),
  });
  if (kindReview) {
    const t = await getTranslations("newsStories");
    return (
      <HubExtrasFrame
        as="page"
        width="reading"
        className="mx-auto max-w-3xl px-6 py-12 sm:px-12"
      >
        <Link
          href={STORYLINE_DRAFT_QUEUE_PATH}
          className="text-muted-foreground text-sm underline underline-offset-4"
        >
          {t("draftReview.backToQueue")}
        </Link>
        <h1
          data-hub-page-title={isOpenCommunitiesEnabled() ? "" : undefined}
          className="mt-8 text-3xl font-semibold"
        >
          {kindReview.title}
        </h1>
        <p className="text-muted-foreground mt-3 text-sm">
          {t("draftReview.proposedBy", { agent: kindReview.agentName })}
        </p>
        <p className="text-muted-foreground mt-1 font-mono text-xs">
          {t("draftReview.draftId", { id: kindReview.id })}
        </p>
        <AgentDraftReview draft={kindReview} />
      </HubExtrasFrame>
    );
  }
  const [draft, staff] = await Promise.all([
    readStorylineDraft(draftId),
    isNewsStaff(session.user.email),
  ]);
  const role = storylineDraftViewerRole({
    viewerId: session.user.id,
    ownerId: draft?.ownerId ?? "",
    staff,
  });
  if (!draft || (role !== "owner" && role !== "editor")) notFound();
  const t = await getTranslations("newsStories");
  const statusKey =
    draft.status === "approved"
      ? "statusApproved"
      : draft.status === "rejected"
        ? "statusRejected"
        : "statusPending";
  return (
    <HubExtrasFrame
      as="page"
      width="reading"
      className="mx-auto max-w-3xl px-6 py-12 sm:px-12"
    >
      <Link
        href={role === "editor" ? STORYLINE_DRAFT_QUEUE_PATH : "/dashboard"}
        className="text-muted-foreground text-sm underline underline-offset-4"
      >
        {t("draftReview.backToQueue")}
      </Link>
      <h1
        data-hub-page-title={isOpenCommunitiesEnabled() ? "" : undefined}
        className="mt-8 text-3xl font-semibold"
      >
        {draft.title}
      </h1>
      <p className="text-muted-foreground mt-3 text-sm">
        {t("draftReview.proposedBy", { agent: draft.agentName })}
      </p>
      <p className="text-muted-foreground mt-1 font-mono text-xs">
        {t("draftReview.draftId", { id: draft.id })}
      </p>
      <p className="mt-4 text-sm">{t(`draftReview.${statusKey}`)}</p>
      {draft.overview ? (
        <p className="mt-6 max-w-prose text-sm leading-relaxed">
          {draft.overview}
        </p>
      ) : null}
      <p className="text-muted-foreground mt-6 max-w-prose text-sm leading-relaxed">
        {role === "editor"
          ? t("draftReview.editorNote")
          : t("draftReview.ownerNote")}
      </p>
      <StorylineDraftReviewActions
        draftId={draft.id}
        canApprove={role === "editor" || role === "owner"}
        asEditor={role === "editor"}
        pending={draft.status === "pending"}
      />
      {role === "editor" ? (
        <p className="mt-6">
          <Link
            href="/news/stories/manage"
            className="text-sm font-medium underline underline-offset-4"
          >
            {t("draftReview.openEditor")}
          </Link>
        </p>
      ) : null}
    </HubExtrasFrame>
  );
}
