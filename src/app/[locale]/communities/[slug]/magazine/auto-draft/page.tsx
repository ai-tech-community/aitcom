import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";

import { AutoDraftSettingsForm } from "@/components/magazines/editor/auto-draft/auto-draft-settings-form";
import { MakeDraftNow } from "@/components/magazines/editor/auto-draft/make-draft-now";
import { IssueHistoryList } from "@/components/magazines/editor/auto-draft/issue-history-list";
import {
  EDITORIAL_CONTROLS,
  EditorialHeader,
} from "@/components/magazines/editor/editorial-page";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { cn } from "@/lib/utils";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/messages";
import {
  communityMagazinePath,
  magazineAutoDraftPath,
} from "@/lib/magazines/paths";
import { getSession } from "@/server/better-auth/server";
import { db } from "@/server/db";
import { loadMagazineDesk } from "@/server/magazines/desk";
import { standingCan } from "@/server/magazines/editorship";
import { getPayloadClient } from "@/server/payload";

export const dynamic = "force-dynamic";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({
    locale: resolveLocale(locale),
    namespace: "magazineEditor.autoDraft",
  });
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function MagazineAutoDraftPage({
  params,
}: {
  params: Params;
}) {
  const { locale, slug } = await params;
  const session = await getSession();
  if (!session?.user) {
    redirect(
      `/${locale}/auth/signin?redirect=/${locale}${magazineAutoDraftPath(slug)}`,
    );
  }
  const desk = await loadMagazineDesk(
    { db, payload: await getPayloadClient() },
    { communitySlug: slug, viewerId: session.user.id },
  );
  if (!desk?.magazine || !standingCan(desk.standing, "edit")) notFound();

  const t = await getTranslations({
    locale: resolveLocale(locale),
    namespace: "magazineEditor.autoDraft",
  });
  const redesign = isOpenCommunitiesEnabled();
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-6",
        redesign && "mx-auto w-full max-w-4xl gap-8",
        redesign && EDITORIAL_CONTROLS,
      )}
    >
      {redesign ? (
        <EditorialHeader
          backHref={communityMagazinePath(slug)}
          backLabel={t("back")}
          title={t("title")}
        >
          <p className="text-muted-foreground max-w-prose text-sm leading-relaxed">
            {t("intro")}
          </p>
        </EditorialHeader>
      ) : (
        <>
          <Link
            href={communityMagazinePath(slug)}
            className="text-muted-foreground w-fit text-sm underline underline-offset-4"
          >
            {t("back")}
          </Link>
          <header className="space-y-2">
            <h1 className="font-community-heading text-2xl font-semibold tracking-tight">
              {t("title")}
            </h1>
            <p className="text-muted-foreground max-w-prose text-sm">
              {t("intro")}
            </p>
          </header>
        </>
      )}
      <MakeDraftNow slug={slug} />
      <AutoDraftSettingsForm slug={slug} />
      <IssueHistoryList slug={slug} />
    </div>
  );
}
