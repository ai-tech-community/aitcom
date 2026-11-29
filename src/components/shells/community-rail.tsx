"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { Compass, Plus, RotateCw } from "lucide-react";
import { CREATE_COMMUNITY_HREF } from "@/components/communities/create-community-link";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useMediaQuery } from "@/hooks/use-media-query";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { HubMembershipSeed } from "@/server/better-auth/hub-session";
import { communityRailPosition } from "./community-frame";
import { CommunityRailScroll } from "./community-rail-scroll";
import {
  CommunityMark,
  CommunityUnreadDot,
  usableMemberships,
} from "./community-switcher";
import { verticalFocusIndex } from "./shell-navigation";
import { useShellUnread } from "./shell-unread";

const railClassName = cn(
  "border-border bg-muted/35 hidden flex-col border-e lg:flex",
  communityRailPosition,
);

type RailTileProps = {
  id: string;
  label: string;
  accessibleName?: string;
  current?: boolean;
  tabIndex: number;
  children: ReactNode;
} & ({ href: string; onRetry?: never } | { href?: never; onRetry: () => void });

function RailTile({
  id,
  href,
  onRetry,
  label,
  accessibleName = label,
  current = false,
  tabIndex,
  children,
}: RailTileProps) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const dismiss = () => setOpen(false);
    const viewport = window.visualViewport;
    window.addEventListener("resize", dismiss);
    viewport?.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("resize", dismiss);
      viewport?.removeEventListener("resize", dismiss);
    };
  }, [open]);

  function dismissOnPointerLeave({ relatedTarget }: PointerEvent) {
    if (
      relatedTarget instanceof Node &&
      (trigger.current?.contains(relatedTarget) ||
        content.current?.contains(relatedTarget))
    ) {
      return;
    }
    setOpen(false);
  }

  const triggerProps = {
    ref: (element: HTMLElement | null) => {
      trigger.current = element;
    },
    "data-rail-tile": id,
    "aria-label": accessibleName,
    tabIndex,
    onPointerLeave: dismissOnPointerLeave,
    className: cn(
      "border-border bg-background hover:bg-secondary focus-visible:outline-ring relative flex size-(--community-rail-icon-size) items-center justify-center rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2",
      current &&
        "ring-foreground before:bg-foreground ring-1 before:absolute before:inset-y-2 before:-start-1 before:w-0.5 before:rounded-full",
    ),
  };

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        {href ? (
          <Link
            {...triggerProps}
            href={href}
            prefetch={false}
            aria-current={current ? "location" : undefined}
          >
            {children}
          </Link>
        ) : (
          <button {...triggerProps} type="button" onClick={onRetry}>
            {children}
          </button>
        )}
      </TooltipTrigger>
      <TooltipContent
        ref={content}
        side="right"
        sideOffset={12}
        dir="auto"
        onPointerLeave={dismissOnPointerLeave}
        // The pseudo-element bridges the side offset for pointer travel.
        className="relative max-w-56 wrap-anywhere before:pointer-events-auto before:absolute before:-inset-x-3 before:inset-y-0 motion-reduce:animate-none"
      >
        {label}
      </TooltipContent>
    </Tooltip>
  );
}

function revealRailTile(list: HTMLDivElement | null, tile: HTMLElement) {
  if (!list?.clientHeight || !list.contains(tile)) return;

  const viewport = list.getBoundingClientRect();
  const bounds = tile.getBoundingClientRect();
  const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(list);
  const top = viewport.top + (parseFloat(scrollPaddingTop) || 0);
  const bottom = viewport.bottom - (parseFloat(scrollPaddingBottom) || 0);

  // Keep the document position independent of focus and scrolling in the rail.
  if (bounds.top < top) list.scrollTop += bounds.top - top;
  else if (bounds.bottom > bottom) list.scrollTop += bounds.bottom - bottom;
}

type CommunityRailProps = {
  memberships: readonly HubMembershipSeed[];
  activeSlug: string;
  retryMemberships?: () => void;
};

export function CommunityRail(props: CommunityRailProps) {
  const desktop = useMediaQuery("(min-width: 64rem)", false);
  // CSS reserves the desktop grid track before hydration. Tile images only
  // mount once the browser confirms the rail is visible.
  return desktop ? (
    <CommunityRailTiles {...props} />
  ) : (
    <div className={railClassName} aria-hidden />
  );
}

function CommunityRailTiles({
  memberships,
  activeSlug,
  retryMemberships,
}: CommunityRailProps) {
  const t = useTranslations("redesign.communityRail");
  const shell = useTranslations("redesign.shell");
  const pathname = usePathname();
  const { communities: unread } = useShellUnread();
  const activeMemberships = usableMemberships(memberships);
  const membershipTiles = activeMemberships.map((item) => ({
    ...item,
    id: `community:${item.slug}`,
  }));
  const currentIndex = membershipTiles.findIndex(
    ({ slug }) => slug === activeSlug,
  );
  const currentId = membershipTiles[currentIndex]?.id;
  const entryId =
    currentId ??
    membershipTiles[0]?.id ??
    (retryMemberships ? "retry" : "create");
  const rail = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [focusedId, setFocusedId] = useState<string>();
  const retryAvailable = !!retryMemberships;
  const focusedTileExists =
    focusedId === "create" ||
    focusedId === "discover" ||
    (focusedId === "retry" && retryAvailable) ||
    membershipTiles.some(({ id }) => id === focusedId);
  const tabStop = focusedTileExists ? focusedId : entryId;

  useLayoutEffect(() => {
    const scrollArea = list.current;
    const current = scrollArea?.querySelector<HTMLElement>(
      '[aria-current="location"]',
    );
    if (!scrollArea || !current) return;

    const reveal = () => {
      const focused = scrollArea.ownerDocument.activeElement;
      if (focused instanceof HTMLElement && scrollArea.contains(focused)) {
        revealRailTile(scrollArea, focused);
      } else if (!rail.current?.contains(focused)) {
        revealRailTile(scrollArea, current);
      }
    };
    reveal();

    const observer = new ResizeObserver(reveal);
    observer.observe(scrollArea);
    return () => observer.disconnect();
  }, [currentId, currentIndex, pathname]);

  useLayoutEffect(() => {
    // A successful retry can remove the focused button. Hand focus to the
    // entry tile if the browser has dropped it back to the document body.
    const nav = rail.current;
    if (
      !focusedId ||
      focusedTileExists ||
      !nav ||
      nav.ownerDocument.activeElement !== nav.ownerDocument.body
    ) {
      return;
    }
    nav.querySelector<HTMLElement>('[data-rail-tile][tabindex="0"]')?.focus({
      preventScroll: true,
    });
  }, [focusedId, focusedTileExists]);

  function moveTileFocus(event: KeyboardEvent<HTMLElement>) {
    const tiles = Array.from(
      event.currentTarget.querySelectorAll<HTMLElement>("[data-rail-tile]"),
    );
    const index = tiles.findIndex((tile) => tile === event.target);
    const next = verticalFocusIndex(event, index, tiles.length);
    if (next === undefined) return;
    event.preventDefault();
    tiles[next]?.focus({ preventScroll: true });
  }

  return (
    <nav
      ref={rail}
      aria-label={t("navigation")}
      data-community-switch-rail=""
      className={railClassName}
      // Claim navigation keys before CommunityRailScroll's page shortcuts.
      onKeyDownCapture={moveTileFocus}
      onFocus={(event) => {
        const tile = event.target;
        if (!tile.dataset.railTile) return;
        setFocusedId(tile.dataset.railTile);
        revealRailTile(list.current, tile);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setFocusedId(undefined);
        }
      }}
    >
      <TooltipProvider>
        <CommunityRailScroll
          ref={list}
          data-community-switch-scroll=""
          className="scroll-py-3 [scrollbar-gutter:stable]"
        >
          <div className="grid justify-items-center gap-2 px-1.5 py-3">
            {membershipTiles.map(({ id, slug, name, logoUrl }) => {
              const label = name ?? slug;
              const current = id === currentId;
              const hasUnread = !current && unread.has(slug);
              return (
                <RailTile
                  key={id}
                  id={id}
                  tabIndex={tabStop === id ? 0 : -1}
                  href={`/communities/${slug}`}
                  label={label}
                  accessibleName={
                    hasUnread
                      ? shell("communityUnread", { name: label })
                      : label
                  }
                  current={current}
                >
                  <CommunityMark
                    name={label}
                    logoUrl={logoUrl}
                    className="size-full rounded-[inherit]"
                  />
                  {hasUnread ? (
                    <span className="bg-background absolute -end-0.5 -top-0.5 rounded-full p-0.5">
                      <CommunityUnreadDot />
                    </span>
                  ) : null}
                </RailTile>
              );
            })}
            {retryMemberships ? (
              <RailTile
                id="retry"
                label={t("retryMemberships")}
                onRetry={retryMemberships}
                tabIndex={tabStop === "retry" ? 0 : -1}
              >
                <RotateCw className="size-4" aria-hidden />
              </RailTile>
            ) : null}
          </div>
        </CommunityRailScroll>
        <div className="border-border grid shrink-0 justify-items-center gap-2 border-t px-2 py-3">
          <RailTile
            id="create"
            href={CREATE_COMMUNITY_HREF}
            label={t("create")}
            tabIndex={tabStop === "create" ? 0 : -1}
          >
            <Plus className="size-5" aria-hidden />
          </RailTile>
          <RailTile
            id="discover"
            href="/communities"
            label={t("discover")}
            tabIndex={tabStop === "discover" ? 0 : -1}
          >
            <Compass className="size-5" aria-hidden />
          </RailTile>
        </div>
      </TooltipProvider>
    </nav>
  );
}
