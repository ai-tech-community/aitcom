import { getTranslations } from "next-intl/server";
import { PortfolioList } from "@/components/portfolio/portfolio-list";
import { OwnerOnlyNotice } from "@/components/members/owner-only-notice";
import { requireMemberProfile } from "@/server/members/profile-page";
import { Link } from "@/i18n/navigation";
type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ page?: string }>;
};
export async function generateMetadata({ params }: Pick<Props, "params">) {
  const { id } = await params;
  const [member, t] = await Promise.all([
    requireMemberProfile(id),
    getTranslations("portfolio"),
  ]);
  return {
    title: t("portfolioBy", { name: member.profile.displayName }),
    robots:
      member.reach.kind === "public"
        ? undefined
        : { index: false, follow: false },
  };
}
export default async function MemberPortfolio({ params, searchParams }: Props) {
  const [{ id }, query, t] = await Promise.all([
    params,
    searchParams,
    getTranslations("portfolio"),
  ]);
  const member = await requireMemberProfile(id);
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-8 sm:py-12">
      <OwnerOnlyNotice reach={member.reach} />
      <header className="space-y-3 border-b pb-5">
        <Link
          href={`/members/${encodeURIComponent(id)}`}
          className="text-sm underline underline-offset-4"
        >
          {t("memberProfile", { name: member.profile.displayName })}
        </Link>
        <h1 className="text-4xl font-semibold tracking-tight">
          {t("portfolioBy", { name: member.profile.displayName })}
        </h1>
        {member.profile.bio && (
          <p className="text-muted-foreground max-w-prose whitespace-pre-wrap">
            {member.profile.bio}
          </p>
        )}
      </header>
      <PortfolioList ownerId={id} standalone pageValue={query.page} />
    </div>
  );
}
