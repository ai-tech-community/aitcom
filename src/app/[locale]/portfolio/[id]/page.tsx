import { getLocale, getTranslations } from "next-intl/server";
import { RosterMessageAction } from "@/components/members/roster-message-action";
import { ShareActions } from "@/components/share/share-actions";
import {
  absoluteLocaleUrl,
  buildOgImageMeta,
  buildOgMeta,
  localeAlternates,
} from "@/lib/metadata";
import {
  portfolioHref,
  readPortfolioIntent,
  type PortfolioSearchParams,
} from "@/lib/portfolio-routes";
import { getSession } from "@/server/better-auth/server";
import { portfolioPreviewImage } from "@/server/members/portfolio";
import { PortfolioList } from "@/components/portfolio/portfolio-list";
import { OwnerOnlyNotice } from "@/components/members/owner-only-notice";
import { requireMemberProfile } from "@/server/members/profile-page";
import { MemberPortfolioLayout } from "@/components/portfolio/member-portfolio-layout";
type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<PortfolioSearchParams>;
};
export async function generateMetadata({ params }: Pick<Props, "params">) {
  const { id } = await params;
  const [member, t] = await Promise.all([
    requireMemberProfile(id),
    getTranslations("portfolio"),
  ]);
  const name = member.profile.displayName;
  const title = t("portfolioBy", { name });
  const bio = member.profile.bio?.trim();
  const description = bio
    ? Array.from(bio).slice(0, 160).join("")
    : t("metaDescription", { name });
  const image = await portfolioPreviewImage(id);
  return {
    title,
    description,
    ...(image
      ? buildOgImageMeta(title, description, image)
      : buildOgMeta(title, description)),
    alternates: await localeAlternates(portfolioHref(id)),
    robots:
      member.reach.kind === "public"
        ? undefined
        : { index: false, follow: false },
  };
}
export default async function MemberPortfolio({ params, searchParams }: Props) {
  const [{ id }, query, t, locale, session] = await Promise.all([
    params,
    searchParams,
    getTranslations("portfolio"),
    getLocale(),
    getSession(),
  ]);
  const member = await requireMemberProfile(id);
  const isOwner = member.audience === "owner";
  const title = t("portfolioBy", { name: member.profile.displayName });
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
      <OwnerOnlyNotice reach={member.reach} />
      <MemberPortfolioLayout
        name={member.profile.displayName}
        title={title}
        bio={member.profile.bio}
        avatarUrl={member.user?.avatarUrl ?? member.user?.image}
        profileHref={`/members/${encodeURIComponent(id)}`}
        profileLabel={t("memberProfile", { name: member.profile.displayName })}
        actions={
          <>
            {member.reach.kind === "public" && (
              <ShareActions
                title={title}
                url={absoluteLocaleUrl(locale, portfolioHref(id))}
                social={false}
              />
            )}
            {!isOwner && (
              <RosterMessageAction
                memberId={id}
                name={member.profile.displayName}
                viewerId={session?.user.id}
              />
            )}
          </>
        }
      >
        <PortfolioList
          ownerId={id}
          standalone
          pageValue={query.page}
          intent={readPortfolioIntent(query)}
        />
      </MemberPortfolioLayout>
    </div>
  );
}
