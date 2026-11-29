"use client";

import { use } from "react";
import { useTranslations } from "next-intl";
import {
  ExtraEmpty,
  ExtraHeading,
  ExtraLoading,
} from "@/components/communities/extras/extra-page";
import { ExtraHomeLink } from "@/components/communities/extras/extra-home-link";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { api } from "@/trpc/react";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/spinner";

export default function CommunityRitualsLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { slug } = use(params);
  const t = useTranslations("communities.manage");
  const extra = useTranslations("redesign.communityExtras");
  const redesign = isOpenCommunitiesEnabled();

  const {
    data: myCommunities,
    isLoading,
    error,
    refetch,
  } = api.communities.getMyCommunities.useQuery();

  const myMembership = myCommunities?.find((c) => c.slug === slug);
  const hasAccess =
    myMembership?.status === "active" &&
    (myMembership.role === "owner" ||
      myMembership.role === "admin" ||
      myMembership.role === "moderator");

  if (redesign && isLoading)
    return (
      <div className="max-w-community mx-auto w-full min-w-0 space-y-6">
        <ExtraHeading title={extra("rituals.title")} />
        <ExtraLoading label={extra("loading")} />
      </div>
    );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (
    redesign &&
    error &&
    error.data?.code !== "UNAUTHORIZED" &&
    error.data?.code !== "FORBIDDEN"
  )
    return (
      <div className="max-w-community mx-auto w-full min-w-0 space-y-6">
        <ExtraHeading title={extra("rituals.title")} />
        <ErrorState onRetry={() => void refetch()} />
      </div>
    );

  if (!hasAccess || !myMembership) {
    if (redesign)
      return (
        <div className="max-w-community mx-auto w-full min-w-0 space-y-6">
          <ExtraHeading title={extra("rituals.title")} />
          <ExtraEmpty
            title={t("accessDenied")}
            description={extra("staffOnly")}
            action={<ExtraHomeLink slug={slug}>{extra("home")}</ExtraHomeLink>}
          />
        </div>
      );
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-muted-foreground text-sm">{t("accessDenied")}</p>
      </div>
    );
  }

  return <>{children}</>;
}
