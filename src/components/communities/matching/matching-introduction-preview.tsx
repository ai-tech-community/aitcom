"use client";

import type { Ref } from "react";
import { MessagesSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import { extraTarget } from "@/components/communities/extras/extra-page";
import { Button } from "@/components/ui/button";

export function MatchingIntroductionPreview({
  actionRef,
  onBegin,
}: {
  actionRef: Ref<HTMLButtonElement>;
  onBegin: () => void;
}) {
  const t = useTranslations("redesign.communityExtras.match");
  const matching = useTranslations("communityMatching");
  const introduction = useTranslations("advisory");

  return (
    <section className="border-border grid items-start gap-6 border-t pt-6 xl:grid-cols-2 xl:gap-12">
      <div className="space-y-4">
        <h2 className="text-lg font-semibold">{t("howItWorks")}</h2>
        <ol className="text-muted-foreground list-decimal space-y-2 ps-5 text-sm leading-relaxed">
          <li>{t("profileStep")}</li>
          <li>{matching("consentHelp")}</li>
        </ol>
        <p className="text-muted-foreground text-sm leading-relaxed">
          {matching("profileDescription")} {t("optOut")}
        </p>
        <Button
          type="button"
          className={extraTarget}
          ref={actionRef}
          onClick={onBegin}
        >
          {t("startProfile")}
        </Button>
      </div>
      <figure className="border-border bg-muted/35 m-0 space-y-3 rounded-lg border p-4 sm:p-5">
        <figcaption className="text-muted-foreground flex items-center gap-2 text-sm">
          <MessagesSquare className="size-4" aria-hidden="true" />
          {t("example")}
        </figcaption>
        <blockquote className="space-y-1">
          <p className="font-medium">{introduction("connectTitle")}</p>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {introduction("connectBody")}
          </p>
        </blockquote>
      </figure>
    </section>
  );
}
