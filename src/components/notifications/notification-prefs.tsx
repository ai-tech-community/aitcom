"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

import { api } from "@/trpc/react";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  DashboardSection,
  SectionBody,
  statusFromQueries,
} from "@/components/dashboard/dashboard-section";
import { cn } from "@/lib/utils";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { NOTIFICATION_SETTINGS_ANCHOR } from "@/lib/dashboard-routes";
import type { HubMailCase } from "@/server/notifications/hub-mail-prefs";
import {
  digestSectionCategory,
  type DigestSection,
} from "@/server/notifications/prefs";

const preferenceHitArea =
  "relative focus-visible:ring-foreground after:absolute after:top-1/2 after:left-1/2 after:size-11 after:-translate-x-1/2 after:-translate-y-1/2 after:content-[''] sm:after:hidden motion-reduce:transition-none";

const HUB_MAIL_ROWS: {
  case: HubMailCase;
  label:
    | "hubMailDm"
    | "hubMailMention"
    | "hubMailPostComment"
    | "hubMailForumReply"
    | "hubMailDigest"
    | "hubMailAgentJob";
  hint:
    | "hubMailDmHint"
    | "hubMailMentionHint"
    | "hubMailPostCommentHint"
    | "hubMailForumReplyHint"
    | "hubMailDigestHint"
    | "hubMailAgentJobHint";
}[] = [
  { case: "dm", label: "hubMailDm", hint: "hubMailDmHint" },
  { case: "mention", label: "hubMailMention", hint: "hubMailMentionHint" },
  {
    case: "postComment",
    label: "hubMailPostComment",
    hint: "hubMailPostCommentHint",
  },
  {
    case: "forumReply",
    label: "hubMailForumReply",
    hint: "hubMailForumReplyHint",
  },
  { case: "digest", label: "hubMailDigest", hint: "hubMailDigestHint" },
  { case: "agentJob", label: "hubMailAgentJob", hint: "hubMailAgentJobHint" },
];

const DIGEST_SECTION_ROWS: {
  section: DigestSection;
  label:
    | "sectionNews"
    | "sectionCommunity"
    | "sectionEvents"
    | "sectionJobs"
    | "sectionStartups";
  hint:
    | "sectionNewsHint"
    | "sectionCommunityHint"
    | "sectionEventsHint"
    | "sectionJobsHint"
    | "sectionStartupsHint";
}[] = [
  { section: "news", label: "sectionNews", hint: "sectionNewsHint" },
  {
    section: "community",
    label: "sectionCommunity",
    hint: "sectionCommunityHint",
  },
  { section: "events", label: "sectionEvents", hint: "sectionEventsHint" },
  { section: "jobs", label: "sectionJobs", hint: "sectionJobsHint" },
  {
    section: "startups",
    label: "sectionStartups",
    hint: "sectionStartupsHint",
  },
];

/** One setting: its name and hint on the left, the switch on the right. */
function PrefRow({
  label,
  hint,
  control,
  redesigned,
}: {
  label: string;
  hint?: string;
  redesigned: boolean;
  control: (ids: { hintId?: string }) => React.ReactNode;
}) {
  const hintId = React.useId();
  return (
    <li
      className={cn(
        "flex items-center justify-between gap-4 py-3",
        redesigned && "min-h-14 pe-2",
      )}
    >
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint && (
          <p
            id={hintId}
            className={cn(
              "text-muted-foreground text-xs text-pretty",
              redesigned && "mt-0.5 leading-relaxed",
            )}
          >
            {hint}
          </p>
        )}
      </div>
      {control({ hintId: hint ? hintId : undefined })}
    </li>
  );
}

function PrefsSkeleton() {
  return (
    <ul className="divide-border divide-y" aria-hidden>
      {Array.from({ length: 4 }, (_, i) => (
        <li key={i} className="flex items-center justify-between gap-4 py-3">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="h-5 w-9 rounded-full" />
        </li>
      ))}
    </ul>
  );
}

/**
 * Email preferences, a section of the Settings tab: Hub emails, the weekly
 * digest, and per community the digest section and announcements. Saves
 * on each switch; a failed save says so.
 */
export function NotificationPrefs() {
  const t = useTranslations("notificationPrefs");
  const redesigned = isOpenCommunitiesEnabled();
  const utils = api.useUtils();
  const prefs = api.notificationPrefs.get.useQuery();
  const communities = api.communities.getMyCommunities.useQuery();
  const mutationOptions = {
    onSuccess: () => {
      void utils.notificationPrefs.get.invalidate();
      toast.success(t("saved"));
    },
    onError: () => {
      toast.error(t("saveFailed"));
    },
  };
  const setOptout =
    api.notificationPrefs.setOptout.useMutation(mutationOptions);
  const setHubMail =
    api.notificationPrefs.setHubMail.useMutation(mutationOptions);

  const data = prefs.data;
  const digestOut = new Set(data?.digestOptOutCommunityIds ?? []);
  const bcastOut = new Set(data?.broadcastOptOutCommunityIds ?? []);
  const sectionOut = new Set(data?.digestOptOutSections ?? []);
  const myCommunities = (communities.data ?? []).filter(
    (c) => c.status === "active",
  );

  return (
    <DashboardSection
      id={NOTIFICATION_SETTINGS_ANCHOR}
      title={t("settingsTitle")}
      className={redesigned ? "max-w-3xl" : undefined}
      // The community list only feeds the per-community switches: if it
      // fails, the Hub and digest switches still show.
      status={statusFromQueries(prefs)}
      skeleton={<PrefsSkeleton />}
    >
      {data && (
        <div className="space-y-8">
          <p className="text-muted-foreground max-w-prose text-sm text-pretty">
            {t("description")}
          </p>

          <div>
            <h3
              className={cn("text-sm font-semibold", redesigned && "text-base")}
            >
              {t("hubMailTitle")}
            </h3>
            <p className="text-muted-foreground mt-1 max-w-prose text-xs text-pretty">
              {t("hubMailHint")}
            </p>
            <ul className="divide-border mt-2 divide-y">
              {HUB_MAIL_ROWS.map((row) => (
                <PrefRow
                  redesigned={redesigned}
                  key={row.case}
                  label={t(row.label)}
                  hint={t(row.hint)}
                  control={({ hintId }) => (
                    <Switch
                      className={redesigned ? preferenceHitArea : undefined}
                      tone={redesigned ? "ink" : undefined}
                      aria-label={t(row.label)}
                      aria-describedby={hintId}
                      checked={data.hubMail[row.case]}
                      disabled={setHubMail.isPending}
                      onCheckedChange={(on) =>
                        setHubMail.mutate({ case: row.case, enabled: on })
                      }
                    />
                  )}
                />
              ))}
            </ul>
          </div>

          <div>
            <h3
              className={cn("text-sm font-semibold", redesigned && "text-base")}
            >
              {t("digestTitle")}
            </h3>
            <p className="text-muted-foreground mt-1 max-w-prose text-xs text-pretty">
              {t("weeklyDigestHint")}
            </p>
            <ul className="divide-border mt-2 divide-y">
              <PrefRow
                redesigned={redesigned}
                label={t("globalDigest")}
                hint={t("globalDigestHint")}
                control={({ hintId }) => (
                  <Switch
                    className={redesigned ? preferenceHitArea : undefined}
                    tone={redesigned ? "ink" : undefined}
                    aria-label={t("globalDigest")}
                    aria-describedby={hintId}
                    checked={!data.globalDigestOptOut}
                    disabled={setOptout.isPending}
                    onCheckedChange={(on) =>
                      setOptout.mutate({
                        communityId: null,
                        category: "digest",
                        optedOut: !on,
                      })
                    }
                  />
                )}
              />
            </ul>

            <fieldset
              disabled={data.globalDigestOptOut}
              className="mt-4 min-w-0"
            >
              <legend className="text-sm font-medium">
                {t("sectionsTitle")}
              </legend>
              <p className="text-muted-foreground mt-1 max-w-prose text-xs text-pretty">
                {data.globalDigestOptOut ? t("sectionsOff") : t("sectionsHint")}
              </p>
              <ul className="divide-border mt-2 divide-y">
                {DIGEST_SECTION_ROWS.map((row) => (
                  <PrefRow
                    redesigned={redesigned}
                    key={row.section}
                    label={t(row.label)}
                    hint={t(row.hint)}
                    control={({ hintId }) => (
                      <Checkbox
                        className={
                          redesigned
                            ? cn(
                                preferenceHitArea,
                                "data-[state=unchecked]:border-muted-foreground",
                              )
                            : undefined
                        }
                        tone="ink"
                        aria-label={t(row.label)}
                        aria-describedby={hintId}
                        checked={!sectionOut.has(row.section)}
                        disabled={
                          data.globalDigestOptOut || setOptout.isPending
                        }
                        onCheckedChange={(on) =>
                          setOptout.mutate({
                            communityId: null,
                            category: digestSectionCategory(row.section),
                            optedOut: on !== true,
                          })
                        }
                      />
                    )}
                  />
                ))}
              </ul>
            </fieldset>

            <SectionBody
              status={statusFromQueries(communities, {
                isEmpty: myCommunities.length === 0,
              })}
              size="compact"
            >
              <div
                className={cn(
                  "mt-4",
                  redesigned &&
                    "grid grid-cols-[minmax(0,1fr)_minmax(min-content,0.3fr)_minmax(min-content,0.35fr)]",
                )}
              >
                <div
                  className={cn(
                    "text-muted-foreground border-border grid grid-cols-[1fr_auto_auto] gap-4 border-b pb-2 text-xs font-medium",
                    redesigned &&
                      "col-span-full grid-cols-subgrid items-end gap-2 text-center [&>span:first-child]:text-start",
                  )}
                >
                  <span>{t("perCommunity")}</span>
                  <span>{t("digestColumn")}</span>
                  <span>{t("broadcastColumn")}</span>
                </div>
                <ul
                  className={cn(
                    "divide-border divide-y",
                    redesigned && "col-span-full grid grid-cols-subgrid",
                  )}
                >
                  {myCommunities.map((c) => (
                    <li
                      key={c.communityId}
                      className={cn(
                        "grid grid-cols-[1fr_auto_auto] items-center gap-4 py-3",
                        redesigned &&
                          "col-span-full min-h-14 grid-cols-subgrid gap-2 [&>button]:justify-self-center",
                      )}
                    >
                      <span className="min-w-0 truncate text-sm font-medium">
                        {c.name}
                      </span>
                      <Switch
                        className={redesigned ? preferenceHitArea : undefined}
                        tone={redesigned ? "ink" : undefined}
                        aria-label={`${c.name} – ${t("digestColumn")}`}
                        checked={!digestOut.has(c.communityId)}
                        disabled={setOptout.isPending}
                        onCheckedChange={(on) =>
                          setOptout.mutate({
                            communityId: c.communityId,
                            category: "digest",
                            optedOut: !on,
                          })
                        }
                      />
                      <Switch
                        className={redesigned ? preferenceHitArea : undefined}
                        tone={redesigned ? "ink" : undefined}
                        aria-label={`${c.name} – ${t("broadcastColumn")}`}
                        checked={!bcastOut.has(c.communityId)}
                        disabled={setOptout.isPending}
                        onCheckedChange={(on) =>
                          setOptout.mutate({
                            communityId: c.communityId,
                            category: "broadcast",
                            optedOut: !on,
                          })
                        }
                      />
                    </li>
                  ))}
                </ul>
              </div>
            </SectionBody>
          </div>
        </div>
      )}
    </DashboardSection>
  );
}
