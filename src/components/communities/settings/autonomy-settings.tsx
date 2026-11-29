"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Skeleton } from "@/components/ui/skeleton";
import { api } from "@/trpc/react";
import { Switch } from "@/components/ui/switch";
import { SettingsSaveBar, useSettingsSaveFeedback } from "./settings-save-bar";
import { useSettingsExitWarning } from "./use-settings-exit-warning";
import { ErrorState } from "@/components/ui/error-state";

export function AutonomySettings({ slug }: { slug: string }) {
  const t = useTranslations("autonomy");
  const redesigned = isOpenCommunitiesEnabled();
  const labels = useTranslations("redesign.adminSettings.labels");
  const copy = useTranslations("redesign.adminSettings.autonomy");
  const manage = useTranslations("communities.manage");
  const utils = api.useUtils();
  const communities = api.communities.getMyCommunities.useQuery();
  const community = communities.data?.find((c) => c.slug === slug);
  const enabled = community?.autonomyLevel === "suggest";
  const [draft, setDraft] = useState<boolean | null>(null);
  const on = redesigned ? (draft ?? enabled) : enabled;
  const dirty = on !== enabled;
  const feedback = useSettingsSaveFeedback();
  useSettingsExitWarning(dirty);
  const setLevel = api.communities.setAutonomyLevel.useMutation({
    onSuccess: async () => {
      await utils.communities.getMyCommunities.invalidate();
      if (redesigned) {
        setDraft(null);
        feedback.markSaved();
      }
    },
  });
  const updateLevel = (checked: boolean) =>
    setLevel.mutate({ slug, level: checked ? "suggest" : "off" });
  if (communities.isError) {
    return <ErrorState onRetry={() => void communities.refetch()} />;
  }
  if (communities.isLoading || !community) {
    return redesigned ? (
      <Skeleton className="h-24" />
    ) : (
      <div className="h-24 animate-pulse rounded-lg border" />
    );
  }
  return (
    <div className="max-w-2xl space-y-4">
      <div>
        <h2 className="font-community-heading text-lg font-semibold">
          {redesigned ? labels("autonomy") : t("title")}
        </h2>
        <p className="text-muted-foreground mt-1 text-sm">{t("description")}</p>
      </div>
      <div
        className={
          redesigned
            ? "border-border flex items-center justify-between gap-3 border-y py-4"
            : "flex items-center justify-between rounded-lg border p-4"
        }
      >
        <div>
          <p className="text-sm font-medium">
            {redesigned ? copy("enabled") : t("enabled")}
          </p>
          <p className="text-muted-foreground text-xs">{t("enabledHint")}</p>
        </div>
        <Switch
          id={redesigned ? "agent-permissions" : undefined}
          aria-label={redesigned ? copy("enabled") : t("enabled")}
          checked={on}
          disabled={setLevel.isPending}
          onCheckedChange={redesigned ? setDraft : updateLevel}
        />
      </div>
      {redesigned && (
        <SettingsSaveBar
          dirty={dirty}
          pending={setLevel.isPending}
          saved={feedback.saved}
          error={setLevel.isError && manage("settingsError")}
          onSave={() => updateLevel(on)}
          onDiscard={() => {
            setDraft(null);
            setLevel.reset();
          }}
        />
      )}
    </div>
  );
}
