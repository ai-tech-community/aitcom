"use client";

import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MessageCircle, Plus } from "lucide-react";
import type { AppLocale } from "@/i18n/messages";
import { Link } from "@/i18n/navigation";
import { api } from "@/trpc/react";
import { CreateCommunityButton } from "@/components/communities/create-community-dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { ActivityLine, NextEventLine } from "./community-signals";
import { communityColor } from "./community-color";
import { squareQueryInput } from "./directory-params";
import { BODY_FRAME } from "./explore-layout";
import { JoinAction } from "./join-action";
import { useSquareRooms } from "./square-rooms";

export function SquareHero({
  headline,
  className,
  compact = false,
  returnAnchor,
}: {
  headline: ReactNode;
  className?: string;
  compact?: boolean;
  returnAnchor?: string;
}) {
  const t = useTranslations("communities.discover");
  const locale = useLocale() as AppLocale;
  const query = api.communities.directory.useQuery(squareQueryInput(locale));
  const rooms = useSquareRooms();
  const items = query.isError ? [] : (query.data?.items ?? []);
  return (
    <section className={cn(!compact && BODY_FRAME, "py-8 sm:py-12", className)}>
      <div className="max-w-2xl">{headline}</div>
      <ul className="mt-6 grid gap-x-10 md:grid-cols-2">
        {items.map((community) => (
          <li
            key={community.id}
            className="border-border flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2 border-t py-4"
          >
            <Link
              href={`/communities/${community.slug}`}
              className="group flex min-w-0 flex-1 items-center gap-3 rounded-sm focus-visible:outline-2"
            >
              <span
                aria-hidden="true"
                className="h-14 w-16 shrink-0 rounded-md sm:w-20"
                style={{ backgroundImage: communityColor(community.id) }}
              />
              <span className="min-w-0 font-semibold wrap-break-word group-hover:underline">
                {community.name}
              </span>
            </Link>
            <JoinAction
              slug={community.slug}
              name={community.name}
              joinPolicy={community.joinPolicy}
              redesigned={compact}
              returnAnchor={returnAnchor}
            />
            <div className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 empty:hidden">
              {community.isNew && (
                <Badge variant="secondary">{t("isNew")}</Badge>
              )}
              {community.memberCount !== null && (
                <span className="text-muted-foreground text-sm">
                  {t("membersCount", { count: community.memberCount })}
                </span>
              )}
              {(community.activeRecently ?? 0) > 0 && (
                <ActivityLine count={community.activeRecently!} />
              )}
              {community.nextEvent && (
                <NextEventLine event={community.nextEvent} />
              )}
              {rooms.data?.talkingCommunities.includes(community.slug) && (
                <span className="inline-flex items-center gap-2 text-sm">
                  <MessageCircle aria-hidden className="size-4" />
                  {t("talkedToday")}
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
      {compact && (
        <CreateCommunityButton variant="outline" className="mt-4 min-h-11">
          <Plus aria-hidden />
          {t("inviteAction")}
        </CreateCommunityButton>
      )}
    </section>
  );
}
