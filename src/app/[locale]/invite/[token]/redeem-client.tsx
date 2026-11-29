"use client";

import { useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { Link, useRouter } from "@/i18n/navigation";
import { toast } from "sonner";
import { EntryFrame } from "@/components/join/entry-frame";
import { Button } from "@/components/ui/button";
import { z } from "zod";
import { ErrorState } from "@/components/ui/error-state";
import { Skeleton } from "@/components/ui/skeleton";

export function RedeemInviteClient({
  token,
  attribution = "",
  community,
}: {
  token: string;
  attribution?: string;
  community?: { name: string; slug: string };
}) {
  const router = useRouter();
  const hasFired = useRef(false);
  const t = useTranslations("communities.invite");
  const entry = useTranslations("redesign.join.invitation");
  const frontDoor = useTranslations("redesign.join.frontDoor");
  const common = useTranslations("common");

  function redeem() {
    const delivery = new URLSearchParams(attribution).get("delivery");
    mutation.mutate({
      token,
      deliveryId:
        delivery && z.uuid().safeParse(delivery).success ? delivery : undefined,
    });
  }

  const mutation = api.communities.redeemInvite.useMutation({
    onSuccess: (data) => {
      if (data.status === "active") {
        if (community)
          toast.success(entry("joined", { community: community.name }));
        router.replace(`/communities/${data.communitySlug}${attribution}`);
      }
      // pending_approval falls through to the pending message below
    },
  });

  useEffect(() => {
    if (hasFired.current) return;
    hasFired.current = true;
    redeem();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (community) {
    if (mutation.data?.status === "pending_approval") {
      return (
        <EntryFrame
          label={entry("label")}
          title={frontDoor("state.pending.title")}
          description={entry("pending", { community: community.name })}
          illustrated
        >
          <Button asChild className="min-h-11">
            <Link href={`/communities/${community.slug}`}>
              {entry("viewRequest")}
            </Link>
          </Button>
          <Button asChild variant="ghost" className="min-h-11">
            <Link href="/communities">{t("browse")}</Link>
          </Button>
        </EntryFrame>
      );
    }
    if (mutation.error?.data?.code === "PRECONDITION_FAILED") {
      return (
        <EntryFrame
          label={entry("label")}
          title={entry("paymentTitle")}
          description={entry("paymentBody", { community: community.name })}
          illustrated
        >
          <Button asChild className="min-h-11 whitespace-normal">
            <Link href={`/communities/${community.slug}/offers`}>
              {frontDoor("viewOffers")}
            </Link>
          </Button>
        </EntryFrame>
      );
    }
    if (mutation.error) {
      return (
        <EntryFrame
          label={entry("label")}
          title={t("errorTitle")}
          description={t("errorBody")}
          illustrated
        >
          <Button type="button" className="min-h-11" onClick={redeem}>
            {common("retry")}
          </Button>
          <Button asChild variant="ghost" className="min-h-11">
            <Link href="/communities">{t("browse")}</Link>
          </Button>
        </EntryFrame>
      );
    }
    return (
      <EntryFrame label={entry("label")} title={community.name} illustrated>
        <div
          role="status"
          aria-label={entry("accepting")}
          className="space-y-4"
        >
          <Skeleton className="h-5 w-4/5" />
          <Skeleton className="h-11 w-full" />
        </div>
      </EntryFrame>
    );
  }

  if (mutation.data?.status === "pending_approval") {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="text-center">
          <p className="text-lg font-medium">{t("pendingTitle")}</p>
          <p className="text-muted-foreground mt-2 text-sm">
            {t("pendingBody")}
          </p>
          <button
            onClick={() => router.replace("/communities")}
            className="text-muted-foreground mt-4 underline"
          >
            {t("browse")}
          </button>
        </div>
      </div>
    );
  }

  if (mutation.error) {
    return (
      <ErrorState
        title={t("errorTitle")}
        description={t("errorBody")}
        onRetry={redeem}
      />
    );
  }

  return (
    <div className="flex min-h-[50vh] items-center justify-center">
      <Skeleton className="h-24 w-full max-w-md" />
    </div>
  );
}
