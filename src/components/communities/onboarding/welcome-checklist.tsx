"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { ArrowDown, Check, Circle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/section-label";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

export function WelcomeChecklist({
  slug,
  secondary = false,
  communityName,
}: {
  slug: string;
  secondary?: boolean;
  communityName?: string;
}) {
  const t = useTranslations("communities.onboarding");
  const join = useTranslations("redesign.join.checklist");
  const common = useTranslations("common");
  const utils = api.useUtils();
  const stageQuery = api.activation.myStage.useQuery({ slug });
  const { data: stage } = stageQuery;
  const {
    data: steps,
    isLoading,
    isError,
    refetch,
  } = api.onboardingSteps.listForMe.useQuery({
    slug,
  });

  const markComplete = api.onboardingSteps.markComplete.useMutation({
    onSuccess: () => void utils.onboardingSteps.listForMe.invalidate({ slug }),
  });

  if (communityName && stage?.stage !== "activated") {
    if (stageQuery.isError || isError) {
      return (
        <div className="border-border space-y-2 border-b pb-4">
          <p role="alert" className="text-muted-foreground text-sm">
            {join("loadError")}
          </p>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 shadow-none"
            onClick={() => {
              void stageQuery.refetch();
              void refetch();
            }}
          >
            {common("retry")}
          </Button>
        </div>
      );
    }
    if (stageQuery.isPending || isLoading) {
      return (
        <Skeleton
          role="status"
          aria-label={common("loading")}
          className="h-32 w-full"
        />
      );
    }
  }

  // Wait for stage; suppress (don't flash) until we know the member isn't activated.
  if (stage === undefined) return null;
  if (stage.stage === "activated") return null;
  if (isError) return null; // supplementary widget — may stay absent on error (No-Silent-Failure)
  // Loading or no steps configured → render nothing.
  if (isLoading || !steps || (!communityName && steps.length === 0))
    return null;

  const total = steps.length;
  const done = steps.filter((s) => s.completed).length;

  return (
    <div
      className={cn(
        "space-y-3 rounded-md border p-4",
        communityName
          ? "border-border bg-card sm:p-5"
          : secondary
            ? "border-border"
            : "bg-primary/5 border-primary/20",
      )}
    >
      <div className={communityName ? "space-y-2" : undefined}>
        {communityName && (
          <SectionLabel as="p" bordered={false}>
            {join("label")}
          </SectionLabel>
        )}
        <h2
          className={
            communityName
              ? "text-xl font-semibold tracking-tight"
              : "font-medium"
          }
        >
          {communityName
            ? join("title", { community: communityName })
            : t("welcomeTitle")}
        </h2>
        <p className="text-muted-foreground text-sm">
          {total ? t("welcomeSubtitle", { done, total }) : join("emptyBody")}
        </p>
        {communityName && total > 0 && (
          <progress
            aria-label={t("welcomeSubtitle", { done, total })}
            value={done}
            max={total}
            className="accent-foreground block h-1.5 w-full"
          />
        )}
      </div>
      {communityName && total === 0 && (
        <Button asChild variant="ink" className="min-h-11">
          <a href="#community-feed-heading">
            {join("openFeed")} <ArrowDown aria-hidden="true" />
          </a>
        </Button>
      )}
      {communityName && markComplete.isError && (
        <p role="alert" className="text-destructive text-sm">
          {join("saveError")}
        </p>
      )}
      <ul className="divide-y">
        {steps.map((step) => {
          const pending =
            markComplete.isPending &&
            markComplete.variables?.stepId === step.id;
          return (
            <li
              key={step.id}
              className="flex items-center justify-between gap-3 py-2"
            >
              <Link
                href={step.href as never}
                className={cn(
                  step.completed
                    ? "text-muted-foreground text-sm line-through"
                    : "text-sm font-medium hover:underline",
                  secondary && "flex min-h-11 items-center",
                )}
              >
                {step.title}
              </Link>
              {step.completed ? (
                <span className="text-muted-foreground flex shrink-0 items-center gap-1 text-xs">
                  <Check className="size-4" /> {t("done")}
                </span>
              ) : (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className={cn(
                    "shrink-0",
                    secondary && "min-h-11 whitespace-normal shadow-none",
                  )}
                  onClick={() => markComplete.mutate({ slug, stepId: step.id })}
                  disabled={pending}
                >
                  <Circle className="size-3" />
                  {pending ? t("saving") : t("markDone")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
