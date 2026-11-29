"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { shellIconButton } from "@/components/shells/shell-navigation";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Link } from "@/i18n/navigation";
import type { FeaturedCommunityCard } from "@/server/communities/featured";

export function LandingCommunityShortcut({
  community,
  children,
}: {
  community: FeaturedCommunityCard;
  children: ReactNode;
}) {
  const { name, slug, description, memberCount } = community;
  const t = useTranslations("featuredCommunities");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Link
          href={`/communities/${slug}`}
          aria-label={name}
          className={shellIconButton}
        >
          {children}
        </Link>
      </TooltipTrigger>
      <TooltipContent
        dir="auto"
        sideOffset={6}
        className="max-w-56 wrap-anywhere motion-reduce:animate-none"
      >
        <span className="block font-medium">{name}</span>
        {description && <span className="mt-1 block">{description}</span>}
        {memberCount !== null && (
          <span className="mt-1 block font-mono">
            {t("membersCount", { count: memberCount })}
          </span>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
