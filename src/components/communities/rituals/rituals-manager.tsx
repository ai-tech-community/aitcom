"use client";

import { useState } from "react";
import { CalendarClock, LockKeyhole, Plus } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import {
  ExtraEmpty,
  ExtraHeading,
  ExtraLoading,
  extraControls,
  extraTarget,
} from "@/components/communities/extras/extra-page";
import { RitualEmptyPreview } from "@/components/communities/extras/extra-empty-previews";
import { useMovingActionFocus } from "@/components/communities/extras/use-moving-action-focus";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { ErrorState } from "@/components/ui/error-state";
import { SectionLabel } from "@/components/ui/section-label";
import { api } from "@/trpc/react";
import { weekdayLabel } from "@/server/communities/rituals";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RitualForm } from "./ritual-form";
import { PendingOccurrences } from "./pending-occurrences";
import { SuggestedRituals } from "./suggested-rituals";
import { DigestRecallSettings } from "@/components/communities/engage/digest-recall-settings";
import { ActivationSettings } from "@/components/communities/activation/activation-settings";
import { OnboardingStepsAdmin } from "@/components/communities/onboarding/onboarding-steps-admin";

export function RitualsManager({ slug }: { slug: string }) {
  const t = useTranslations("redesign.communityExtras");
  const format = useFormatter();
  const redesign = isOpenCommunitiesEnabled();
  const [showForm, setShowForm] = useState(false);
  const { actionRef, restore: restoreAddFocus } = useMovingActionFocus();
  const closeForm = () => {
    if (redesign) restoreAddFocus();
    setShowForm(false);
  };
  const utils = api.useUtils();
  const { data, isLoading, error, refetch } = api.rituals.list.useQuery({
    slug,
  });

  const setStatus = api.rituals.setStatus.useMutation({
    onSuccess: () => {
      void utils.rituals.list.invalidate({ slug });
    },
  });

  // Non-managers shouldn't see this surface at all.
  if (!redesign && error?.data?.code === "FORBIDDEN") {
    return (
      <p className="text-muted-foreground py-4 text-sm">
        You don&apos;t manage this community.
      </p>
    );
  }

  if (!redesign && error) {
    return <p className="text-destructive py-4 text-sm">{error.message}</p>;
  }

  const addRitual = (
    <Button
      ref={redesign ? actionRef : undefined}
      size={redesign ? "default" : "sm"}
      className={redesign ? extraTarget : undefined}
      onClick={() => setShowForm(true)}
    >
      {redesign && <Plus aria-hidden="true" />}
      {redesign ? t("rituals.add") : "Add ritual"}
    </Button>
  );

  const followUp = (
    <>
      <DigestRecallSettings
        slug={slug}
        switchTone={redesign ? "ink" : undefined}
      />
      <ActivationSettings
        slug={slug}
        switchTone={redesign ? "ink" : undefined}
      />
      <OnboardingStepsAdmin
        slug={slug}
        buttonVariant={redesign ? "secondary" : undefined}
      />
    </>
  );

  if (redesign && error)
    return (
      <div className="max-w-community mx-auto w-full min-w-0 space-y-6">
        <ExtraHeading
          title={t("rituals.title")}
          description={t("rituals.description")}
        />
        {error.data?.code === "FORBIDDEN" ? (
          <ExtraEmpty
            icon={<LockKeyhole />}
            title={t("rituals.denied")}
            description={t("staffOnly")}
          />
        ) : (
          <ErrorState onRetry={() => void refetch()} />
        )}
      </div>
    );

  return (
    <div
      className={
        redesign
          ? `max-w-community mx-auto w-full min-w-0 space-y-8 sm:space-y-10 ${extraControls}`
          : "space-y-8 py-4"
      }
    >
      <div className="space-y-4">
        {redesign ? (
          <ExtraHeading
            title={t("rituals.title")}
            description={t("rituals.description")}
            action={
              !showForm && (isLoading || !!data?.length) ? addRitual : undefined
            }
          />
        ) : (
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-community-heading text-lg font-semibold">
                Rituals
              </h2>
              <p className="text-muted-foreground text-sm">
                Recurring prompts that post on a weekly cadence.
              </p>
            </div>
            {!showForm && addRitual}
          </div>
        )}

        {showForm && <RitualForm slug={slug} onDone={closeForm} />}

        <div className={redesign ? "mt-6" : "rounded-lg border"}>
          {redesign && !!data?.length && (
            <SectionLabel>{t("rituals.scheduled")}</SectionLabel>
          )}
          {isLoading && redesign ? (
            <ExtraLoading label={t("loading")} />
          ) : isLoading ? (
            <div
              role="status"
              aria-label="Loading rituals"
              className="h-24 animate-pulse"
            />
          ) : redesign && !data?.length ? (
            <ExtraEmpty
              icon={<CalendarClock />}
              title={t("rituals.emptyTitle")}
              description={t("rituals.empty")}
              action={showForm ? undefined : addRitual}
              preview={<RitualEmptyPreview />}
            />
          ) : !data || data.length === 0 ? (
            <p className="text-muted-foreground p-6 text-center text-sm">
              No rituals yet. Add one to get started.
            </p>
          ) : (
            <div className={redesign ? "divide-y border-b" : "divide-y"}>
              {data.map((r) => (
                <div
                  key={r.id}
                  className={
                    redesign
                      ? "flex flex-wrap items-center justify-between gap-2 py-3 sm:gap-3"
                      : "flex items-center justify-between gap-3 p-4"
                  }
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={
                        redesign
                          ? "text-base font-semibold wrap-break-word"
                          : "truncate text-sm font-medium"
                      }
                    >
                      {r.title}
                    </p>
                    <div
                      className={
                        redesign
                          ? "text-muted-foreground mt-1 flex flex-wrap items-center gap-2 text-xs"
                          : "text-muted-foreground mt-1 flex items-center gap-2 text-xs"
                      }
                    >
                      <span>
                        {redesign
                          ? format.dateTime(
                              new Date(Date.UTC(2024, 0, 7 + r.weekday)),
                              { weekday: "long", timeZone: "UTC" },
                            )
                          : weekdayLabel(r.weekday)}
                      </span>
                      <Badge variant="outline" className="text-xs">
                        {redesign
                          ? t(`rituals.mode.${r.mode}`)
                          : r.mode === "auto"
                            ? "Auto"
                            : "Review"}
                      </Badge>
                      <Badge
                        variant={
                          r.status === "active" ? "secondary" : "outline"
                        }
                        className="text-xs capitalize"
                      >
                        {redesign ? t(`rituals.status.${r.status}`) : r.status}
                      </Badge>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="shrink-0"
                    onClick={() =>
                      setStatus.mutate({
                        slug,
                        ritualId: r.id,
                        status: r.status === "active" ? "paused" : "active",
                      })
                    }
                    disabled={
                      setStatus.isPending &&
                      setStatus.variables?.ritualId === r.id
                    }
                  >
                    {redesign
                      ? t(
                          r.status === "active"
                            ? "rituals.pause"
                            : "rituals.resume",
                        )
                      : r.status === "active"
                        ? "Pause"
                        : "Resume"}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <SuggestedRituals slug={slug} redesign={redesign} />

      <PendingOccurrences slug={slug} redesign={redesign} />

      {redesign ? (
        <section className="space-y-6">
          <SectionLabel>{t("rituals.followUp")}</SectionLabel>
          {followUp}
        </section>
      ) : (
        followUp
      )}
    </div>
  );
}
