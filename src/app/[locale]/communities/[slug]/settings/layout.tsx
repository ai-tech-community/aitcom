"use client";

import { Suspense, use } from "react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/trpc/react";
import { Spinner } from "@/components/ui/spinner";
import { SettingsFieldFocus } from "@/components/communities/settings/settings-field-focus";
import { SettingsSidebar } from "@/components/communities/settings/settings-sidebar";

export default function CommunitySettingsLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ slug: string; locale: string }>;
}) {
  const { slug } = use(params);
  const t = useTranslations("communities.manage");

  const copy = useTranslations("redesign.adminSettings");
  const redesigned = isOpenCommunitiesEnabled();
  const pathname = usePathname();
  const communityPath = `/communities/${slug}`;
  const settingsPath = `${communityPath}/settings`;

  const {
    data: myCommunities,
    isLoading,
    isError,
    error,
    refetch,
  } = api.communities.getMyCommunities.useQuery();

  const myMembership = myCommunities?.find((c) => c.slug === slug);
  const isAdminOrOwner =
    myMembership?.role === "owner" || myMembership?.role === "admin";
  const { data: magazineSettings } = api.magazines.getSettings.useQuery(
    { slug },
    { enabled: redesigned && isAdminOrOwner },
  );
  const { data: community } = api.communities.getBySlug.useQuery(
    { slug },
    { enabled: redesigned && isAdminOrOwner && pathname === settingsPath },
  );

  if (redesigned && isLoading) return <SettingsSkeleton />;
  const refused =
    error?.data?.code === "UNAUTHORIZED" || error?.data?.code === "FORBIDDEN";
  if (redesigned && isError && !refused && !myMembership)
    return <ErrorState onRetry={refetch} />;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (redesigned && !isAdminOrOwner) {
    return (
      <EmptyState
        title={t("accessDenied")}
        description={copy("staffRequired")}
        action={
          <Button asChild variant="outline">
            <Link href={communityPath}>{copy("backToCommunity")}</Link>
          </Button>
        }
      />
    );
  }

  if (!isAdminOrOwner || !myMembership) {
    return (
      <div className="flex items-center justify-center py-16">
        <p className="text-muted-foreground text-sm">{t("accessDenied")}</p>
      </div>
    );
  }

  if (redesigned) {
    const navigation = (
      <SettingsSidebar
        slug={slug}
        memberRole={myMembership.role}
        communityName={myMembership.name}
        hasMagazine={!!magazineSettings?.magazine}
        canReviewJoinRequests={community?.joinPolicy === "approval_required"}
      />
    );
    if (pathname === settingsPath)
      return <div className="@container">{navigation}</div>;

    return (
      <div className="@container">
        <div
          data-settings-workspace
          className="mx-auto flex w-full max-w-6xl flex-col gap-5 @3xl:flex-row @3xl:gap-4"
        >
          {navigation}
          <div
            data-settings-fields
            className="@3xl:border-border min-w-0 flex-1 @3xl:border-s @3xl:ps-5"
          >
            <Suspense fallback={null}>
              <SettingsFieldFocus />
            </Suspense>
            {pathname === `${settingsPath}/ownership` &&
            myMembership.role !== "owner" ? (
              <EmptyState
                title={copy("ownerOnly")}
                description={copy("ownerRequired")}
                action={
                  <Button asChild variant="outline">
                    <Link href={settingsPath}>{copy("allSettings")}</Link>
                  </Button>
                }
              />
            ) : (
              children
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    // Columns follow the settings area's own width, not the screen's: the
    // community rail takes part of the screen from `lg`.
    <div className="@container">
      <div className="flex flex-col gap-6 @3xl:flex-row @3xl:items-start @3xl:gap-8">
        <SettingsSidebar slug={slug} memberRole={myMembership.role} />
        <div className="min-w-0 flex-1">{children}</div>
      </div>
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className="mx-auto max-w-5xl space-y-4" aria-busy="true">
      <Skeleton className="h-10 w-56 max-w-full" />
      <Skeleton className="h-11 w-full max-w-lg" />
      <div className="grid gap-5 border-t pt-5 sm:grid-cols-2">
        <Skeleton className="h-56 w-full" />
        <Skeleton className="hidden h-56 w-full sm:block" />
      </div>
    </div>
  );
}
