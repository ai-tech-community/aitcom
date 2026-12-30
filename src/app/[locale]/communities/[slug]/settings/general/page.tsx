"use client";

import { use } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { SettingsForm } from "@/components/communities/manage/settings-form";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { SettingsLoading } from "@/components/communities/settings/settings-loading";
import { Spinner } from "@/components/ui/spinner";
import { ErrorState } from "@/components/ui/error-state";

export default function GeneralSettingsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const t = useTranslations("communities.manage");
  const settings = useTranslations("communities.settings.sidebar");

  const {
    data: community,
    isLoading,
    isError,
    refetch,
  } = api.communities.getBySlug.useQuery({
    slug,
  });

  if (isLoading) {
    if (isOpenCommunitiesEnabled()) return <SettingsLoading />;
    return (
      <div className="flex items-center justify-center py-16">
        <Spinner className="size-6" />
      </div>
    );
  }

  if (isError) return <ErrorState onRetry={refetch} />;
  if (!community) return null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-community-heading text-lg font-semibold tracking-tight">
          {isOpenCommunitiesEnabled() ? settings("general") : t("settings")}
        </h2>
        <p className="text-muted-foreground text-sm">{community.name}</p>
      </div>
      <SettingsForm
        key={slug}
        slug={slug}
        discovery={community.discovery}
        initialData={{
          name: community.name,
          description: community.description,
          logoUrl: community.logoUrl,
          bannerUrl: community.bannerUrl,
          joinPolicy: community.joinPolicy,
          isListedInDirectory: community.isListedInDirectory,
          feedPostPolicy: community.feedPostPolicy ?? "all_members",
          newsSector: community.newsSector ?? "ai",
        }}
      />
    </div>
  );
}
