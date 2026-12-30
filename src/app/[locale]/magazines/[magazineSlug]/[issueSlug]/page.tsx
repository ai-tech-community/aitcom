import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { cache } from "react";

import { IssueReader } from "@/components/magazines/reading/issue-reader";
import { MagazineMembersOnly } from "@/components/magazines/reading/members-only";
import { MagazineFontScope } from "@/components/magazines/reading/magazine-font-scope";
import { resolveLocale, type AppLocale } from "@/i18n/messages";
import { isIssueIndexable } from "@/lib/magazines/indexing";
import { issuePath, issueShareImagePath } from "@/lib/magazines/paths";
import {
  absoluteLocaleUrl,
  buildOgImageMeta,
  buildOgMeta,
  localeAlternates,
} from "@/lib/metadata";
import { getSession } from "@/server/better-auth/server";
import { communitySearchRobots } from "@/server/communities/community-discovery";
import { db } from "@/server/db";
import {
  loadIssuePage,
  loadIssueMembershipGate,
} from "@/server/magazines/reading";
import { getPayloadClient } from "@/server/payload";

// Access is decided per request: a visibility change shows on the next
// request (ADR-0042), never from a cache.
export const dynamic = "force-dynamic";

type Params = Promise<{
  locale: string;
  magazineSlug: string;
  issueSlug: string;
}>;

/** One load per request, shared by the metadata and the page. */
const loadPage = cache(
  async (magazineSlug: string, issueSlug: string, locale: AppLocale) => {
    const [session, payload] = await Promise.all([
      getSession(),
      getPayloadClient(),
    ]);
    const viewerId = session?.user?.id ?? null;
    const opts = { magazineSlug, issueSlug, viewerId, locale };
    const data = await loadIssuePage({ db, payload }, opts);
    const gate = data
      ? null
      : await loadIssueMembershipGate({ db, payload }, opts);
    return { data, gate, signedIn: viewerId !== null };
  },
);

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { locale: rawLocale, magazineSlug, issueSlug } = await params;
  const locale = resolveLocale(rawLocale);
  const { data, gate } = await loadPage(magazineSlug, issueSlug, locale);
  if (!data) {
    if (!gate) return {};
    const t = await getTranslations({ locale, namespace: "magazines.access" });
    return {
      title: t("membersOnlyTitle"),
      robots: { index: false, follow: false },
    };
  }

  const { magazine, community, issue } = data;
  const t = await getTranslations({ locale, namespace: "magazines.meta" });
  const title = `${issue.title} · ${magazine.name}`;
  const description =
    magazine.description ??
    t("issueDescription", {
      number: issue.number,
      magazine: magazine.name,
      community: community.name,
    });
  // Only an issue anyone may read is indexed: the effective value, so an
  // unconfirmed public issue in an unlisted community stays out (F10).
  const indexable = isIssueIndexable(issue, magazine);

  return {
    title,
    description,
    ...(issue.outsiderReach !== "none"
      ? buildOgImageMeta(
          title,
          description,
          issueShareImagePath(locale, magazine, issue),
        )
      : issue.coverImageUrl
        ? buildOgImageMeta(title, description, issue.coverImageUrl)
        : buildOgMeta(issue.title, description, magazine.name)),
    alternates: await localeAlternates(issuePath(magazine, issue)),
    ...(indexable
      ? await communitySearchRobots(db, { slug: community.slug })
      : { robots: { index: false } }),
  };
}

export default async function IssuePage({ params }: { params: Params }) {
  const { locale: rawLocale, magazineSlug, issueSlug } = await params;
  const locale = resolveLocale(rawLocale);
  const { data, gate, signedIn } = await loadPage(
    magazineSlug,
    issueSlug,
    locale,
  );
  if (!data) {
    if (!gate) notFound();
    return (
      <MagazineMembersOnly
        locale={locale}
        communitySlug={gate.community.slug}
        signedIn={signedIn}
        returnPath={`/${locale}${issuePath({ slug: magazineSlug }, { slug: issueSlug })}`}
      />
    );
  }
  return (
    <MagazineFontScope
      font={data.magazine.font}
      fontPair={data.magazine.themeFontPair}
      accent={data.magazine.themeAccent}
    >
      <IssueReader
        data={data}
        locale={locale}
        url={absoluteLocaleUrl(locale, issuePath(data.magazine, data.issue))}
      />
    </MagazineFontScope>
  );
}
