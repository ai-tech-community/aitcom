"use client";

import { use } from "react";
import { useTranslations } from "next-intl";
import {
  extraControls,
  ExtraEmpty,
  ExtraHeading,
  ExtraLoading,
} from "@/components/communities/extras/extra-page";
import { ExtraHomeLink } from "@/components/communities/extras/extra-home-link";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { api } from "@/trpc/react";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";

export default function CommunityInsightsLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { slug } = use(params);
  const t = useTranslations("communities.insights");
  const extra = useTranslations("redesign.communityExtras");
  const redesign = isOpenCommunitiesEnabled();

  const {
    data: myCommunities,
    isLoading,
    isError,
    error,
    refetch,
  } = api.communities.getMyCommunities.useQuery();

  const myMembership = myCommunities?.find((c) => c.slug === slug);
  const hasAccess =
    myMembership?.status === "active" &&
    (myMembership.role === "owner" ||
      myMembership.role === "admin" ||
      myMembership.role === "moderator");

  const denied =
    error?.data?.code === "UNAUTHORIZED" || error?.data?.code === "FORBIDDEN";

  if (redesign) {
    let status: React.ReactNode;
    if (isError && !denied) {
      status = (
        <ErrorState className={extraControls} onRetry={() => void refetch()} />
      );
    } else if (isLoading) {
      status = <ExtraLoading label={extra("loading")} />;
    } else if (denied || !hasAccess) {
      status = (
        <ExtraEmpty
          title={t("accessDenied")}
          description={extra("staffOnly")}
          action={<ExtraHomeLink slug={slug}>{extra("home")}</ExtraHomeLink>}
        />
      );
    } else {
      return <>{children}</>;
    }

    return (
      <div className="max-w-community mx-auto w-full min-w-0 space-y-6">
        <ExtraHeading title={extra("insights.title")} />
        {status}
      </div>
    );
  }

  if (isError) return <ErrorState onRetry={() => void refetch()} />;

  if (isLoading || !myCommunities) {
    return (
      <div role="status" aria-label={t("loading")} className="space-y-4 py-4">
        <Skeleton className="h-16" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (denied || !hasAccess || !myMembership) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-muted-foreground text-sm">{t("accessDenied")}</p>
      </div>
    );
  }

  return <>{children}</>;
}
