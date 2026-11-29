"use client";

import { useId } from "react";
import { Trophy } from "lucide-react";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { ExtraEmpty } from "@/components/communities/extras/extra-page";
import { ReferrerEmptyPreview } from "@/components/communities/extras/extra-empty-previews";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { SectionLabel } from "@/components/ui/section-label";

export function ReferralLeaderboard() {
  const t = useTranslations("referral");
  const extra = useTranslations("redesign.communityExtras");
  const redesign = isOpenCommunitiesEnabled();
  const titleId = useId();
  const Container = redesign ? "section" : "div";
  const { data, isLoading, isError } = api.referral.leaderboard.useQuery({
    limit: 20,
  });

  if (isError) return null; // supplementary widget — may stay absent on error (No-Silent-Failure)

  return (
    <Container
      aria-labelledby={redesign ? titleId : undefined}
      className={redesign ? "space-y-3" : "space-y-4 rounded-lg border p-6"}
    >
      {redesign ? (
        <SectionLabel id={titleId}>{t("leaderboardTitle")}</SectionLabel>
      ) : (
        <h2 className="font-community-heading text-lg font-semibold">
          {t("leaderboardTitle")}
        </h2>
      )}

      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) =>
            redesign ? (
              <Skeleton key={i} className="h-11" />
            ) : (
              <div key={i} className="bg-muted h-10 animate-pulse rounded" />
            ),
          )}
        </div>
      ) : !data || data.length === 0 ? (
        redesign ? (
          <ExtraEmpty
            icon={<Trophy />}
            title={t("leaderboardEmpty")}
            description={extra("referrals.empty")}
            preview={<ReferrerEmptyPreview />}
          />
        ) : (
          <EmptyState title={t("leaderboardEmpty")} />
        )
      ) : (
        <ol className={redesign ? "divide-y border-b" : "space-y-2"}>
          {data.map((row, index) => (
            <li
              key={row.userId}
              className={
                redesign
                  ? "flex flex-wrap items-center justify-between gap-2 px-2 py-3"
                  : "flex items-center justify-between rounded-lg border px-4 py-3"
              }
            >
              <div className="flex items-center gap-3">
                <span className="text-muted-foreground w-6 text-right text-sm font-medium">
                  #{index + 1}
                </span>
                <span className="text-sm font-medium">
                  {row.name ?? (redesign ? extra("member") : "Member")}
                </span>
              </div>
              <span className="text-muted-foreground text-sm">
                {t("referralCount", { count: row.referralCount })}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Container>
  );
}
