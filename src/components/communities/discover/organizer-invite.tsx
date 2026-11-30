"use client";

import { useTranslations } from "next-intl";
import { CreateCommunityButton } from "@/components/communities/create-community-dialog";
import { cn } from "@/lib/utils";
import { communityColor } from "./community-color";

export function OrganizerInvite({
  className,
  redesigned = false,
}: {
  className?: string;
  redesigned?: boolean;
}) {
  const t = useTranslations("communities.discover");
  return (
    <section
      aria-labelledby="organizer-invite-title"
      className={cn(
        "border-border grid overflow-hidden rounded-xl border md:grid-cols-5",
        className,
      )}
    >
      <div className="flex flex-col items-start gap-4 p-6 sm:p-8 md:col-span-3">
        <h2
          id="organizer-invite-title"
          className="text-2xl leading-tight font-semibold tracking-[-0.01em] text-balance"
        >
          {t("inviteTitle")}
        </h2>
        <p className="text-muted-foreground max-w-prose text-base leading-relaxed text-pretty">
          {t("inviteBody")}
        </p>
        <CreateCommunityButton
          variant={redesigned ? "outline" : "ink"}
          size="lg"
          className={cn("mt-2", redesigned && "min-h-11 shadow-none")}
        >
          {t("inviteAction")}
        </CreateCommunityButton>
      </div>
      <div
        aria-hidden="true"
        className="h-16 md:col-span-2 md:h-auto"
        style={{ backgroundImage: communityColor("organizer-invite") }}
      />
    </section>
  );
}
