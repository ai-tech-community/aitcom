"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { HomeHeroPlaza, type BoardLink } from "../town-square/home-hero-plaza";
import type { NoticeBoardContent } from "../town-square/town-square-scene";

export function LandingTownSquare({
  board,
  boardLink,
}: {
  board: NoticeBoardContent;
  boardLink: BoardLink;
}) {
  const t = useTranslations("redesign.landing");
  const [opened, setOpened] = useState(false);

  return (
    <details
      className="group border-border border-t"
      onToggle={(event) => {
        if (event.currentTarget.open) setOpened(true);
      }}
    >
      <summary className="focus-visible:ring-ring flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-sm text-sm font-medium outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
        {t("townSquare")}
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 group-open:rotate-180"
        />
      </summary>
      {opened && (
        <HomeHeroPlaza board={board} boardLink={boardLink} redesigned>
          {null}
        </HomeHeroPlaza>
      )}
    </details>
  );
}
