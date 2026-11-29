"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import {
  SettingsSaveBar,
  useSettingsSaveFeedback,
} from "@/components/communities/settings/settings-save-bar";
import { useSettingsExitWarning } from "@/components/communities/settings/use-settings-exit-warning";
import { SettingsLoading } from "@/components/communities/settings/settings-loading";
import { ErrorState } from "@/components/ui/error-state";
import { api } from "@/trpc/react";
import { Switch } from "@/components/ui/switch";

type Config = {
  crossPromote: boolean;
  referralsEnabled: boolean;
};

export function AcquireSettings({ slug }: { slug: string }) {
  const redesigned = isOpenCommunitiesEnabled();
  const copy = useTranslations("redesign.adminSettings.acquire");
  const labels = useTranslations("redesign.adminSettings.labels");
  const utils = api.useUtils();
  const { data, isLoading, error, refetch } = api.acquireConfig.get.useQuery({
    slug,
  });
  const [draft, setDraft] = useState<Config | null>(null);

  const feedback = useSettingsSaveFeedback();
  const dirty = !!(
    redesigned &&
    draft &&
    data &&
    (draft.crossPromote !== data.crossPromote ||
      draft.referralsEnabled !== data.referralsEnabled)
  );
  useSettingsExitWarning(dirty);

  const set = api.acquireConfig.set.useMutation({
    onSuccess: async () => {
      if (redesigned) {
        await utils.acquireConfig.get.invalidate({ slug });
        setDraft(null);
        feedback.markSaved();
      } else {
        void utils.acquireConfig.get.invalidate({ slug });
      }
    },
    onError: () => {
      if (!redesigned && data) setDraft(data);
    },
  });

  useEffect(() => {
    if (!redesigned && data) setDraft(data);
  }, [data, redesigned]);

  // Owner/admin-only surface — hide entirely when the procedure forbids.
  if (error?.data?.code === "FORBIDDEN") return null;
  if (redesigned && error) return <ErrorState onRetry={refetch} />;
  if (redesigned && isLoading) return <SettingsLoading />;

  const current = draft ?? data ?? null;

  const update = (patch: Partial<Config>) => {
    if (!current) return;
    const next = { ...current, ...patch };
    setDraft(next);
    if (!redesigned) set.mutate({ slug, ...next });
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-community-heading text-lg font-semibold">
          {redesigned ? labels("acquire") : "Acquire settings"}
        </h2>
        <p className="text-muted-foreground text-sm">
          {redesigned
            ? copy("description")
            : "Configure how your community acquires new members."}
        </p>
      </div>

      <div
        className={redesigned ? "border-border border-y" : "rounded-lg border"}
      >
        {isLoading || !current ? (
          <div
            role="status"
            aria-label="Loading acquire settings"
            className="h-32 animate-pulse"
          />
        ) : (
          <div className="divide-y">
            <Row
              id={redesigned ? "community-recommendations" : undefined}
              label={redesigned ? copy("promotion") : "Cross-promote community"}
              description={
                redesigned
                  ? copy("promotionHint")
                  : "Allow your community to be recommended to members of similar communities."
              }
              checked={current.crossPromote}
              disabled={set.isPending}
              onCheckedChange={(v) => update({ crossPromote: v })}
            />
            <Row
              id={redesigned ? "community-referrals" : undefined}
              label={redesigned ? copy("referrals") : "Enable referrals"}
              description={
                redesigned
                  ? copy("referralsHint")
                  : "Allow members to refer others and earn XP credit when their referrals join."
              }
              checked={current.referralsEnabled}
              disabled={set.isPending}
              onCheckedChange={(v) => update({ referralsEnabled: v })}
            />
          </div>
        )}
      </div>
      {redesigned && (
        <SettingsSaveBar
          dirty={dirty}
          pending={set.isPending}
          saved={feedback.saved}
          error={set.isError && copy("failed")}
          onSave={() => {
            if (draft) set.mutate({ slug, ...draft });
          }}
          onDiscard={() => {
            setDraft(null);
            set.reset();
          }}
        />
      )}
    </div>
  );
}

function Row({
  id,
  label,
  description,
  checked,
  disabled,
  onCheckedChange,
}: {
  id?: string;
  label: string;
  description: string;
  checked: boolean;
  disabled: boolean;
  onCheckedChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 p-4">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        <p className="text-muted-foreground mt-1 text-xs">{description}</p>
      </div>
      <Switch
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        className="shrink-0"
      />
    </label>
  );
}
