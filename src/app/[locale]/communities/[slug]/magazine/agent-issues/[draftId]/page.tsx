import { PageMain } from "@/components/page-main";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AgentIssueReviewActions } from "@/components/magazines/editor/agent-issue-review-actions";
import {
  EDITORIAL_CONTROLS,
  EditorialHeader,
} from "@/components/magazines/editor/editorial-page";
import { Badge } from "@/components/ui/badge";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { cn } from "@/lib/utils";
import { SectionLabel } from "@/components/ui/section-label";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/messages";
import { communityMagazinePath } from "@/lib/magazines/paths";
import { getSession } from "@/server/better-auth/server";
import { db } from "@/server/db";
import { readAgentIssueReview } from "@/server/magazines/agent-magazine";
import { getPayloadClient } from "@/server/payload";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string; draftId: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: resolveLocale(locale),
    namespace: "magazineEditor.agentIssueReview",
  });
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

export default async function AgentIssueReviewPage({
  params,
}: {
  params: Params;
}) {
  const { locale, slug, draftId } = await params;
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(
      `/${locale}/auth/signin?redirect=/${locale}${communityMagazinePath(slug)}/agent-issues/${draftId}`,
    );
  }
  const review = await readAgentIssueReview(
    { db, payload: await getPayloadClient() },
    session.user.id,
    draftId,
  );
  if (review?.communitySlug !== slug) notFound();
  const t = await getTranslations("magazineEditor.agentIssueReview");
  const statusKey =
    review.status === "published"
      ? "published"
      : review.status === "rejected"
        ? "rejected"
        : "pending";
  const redesign = isOpenCommunitiesEnabled();
  const attribution = t("proposedBy", { agent: review.agentName });
  const draftReference = t("draftId", { id: review.draftId });
  const status = t(statusKey);
  return (
    <PageMain
      className={cn(
        "mx-auto flex max-w-3xl flex-col gap-6 px-6 py-12",
        redesign && "w-full px-0 py-0",
        redesign && EDITORIAL_CONTROLS,
      )}
    >
      {!redesign && <SectionLabel>{t("kicker")}</SectionLabel>}
      {redesign && (
        <EditorialHeader
          backHref={communityMagazinePath(slug)}
          backLabel={t("back")}
          title={review.title}
        >
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <Badge variant="outline" className="font-normal">
              {status}
            </Badge>
            <p className="text-muted-foreground text-sm">{attribution}</p>
          </div>
          <p className="text-muted-foreground font-mono text-xs [overflow-wrap:anywhere]">
            {draftReference}
          </p>
        </EditorialHeader>
      )}
      <div>
        {!redesign && (
          <>
            <Link
              href={communityMagazinePath(slug)}
              className="text-muted-foreground text-sm underline underline-offset-4"
            >
              {t("back")}
            </Link>
            <h1 className="mt-6 text-3xl font-semibold">{review.title}</h1>
            <p className="text-muted-foreground mt-3 text-sm">{attribution}</p>
            <p className="text-muted-foreground mt-1 font-mono text-xs">
              {draftReference}
            </p>
            <p className="mt-4 text-sm">{status}</p>
          </>
        )}
        <p
          className={cn(
            "text-muted-foreground max-w-prose text-sm leading-relaxed",
            !redesign && "mt-6",
          )}
        >
          {review.isEditor ? t("editorNote") : t("ownerNote")}
        </p>
        <AgentIssueReviewActions
          draftId={review.draftId}
          canApprove={review.canApprove}
        />
      </div>
    </PageMain>
  );
}
