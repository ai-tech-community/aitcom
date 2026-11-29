"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { Compass, Plus } from "lucide-react";
import { CREATE_COMMUNITY_HREF } from "@/components/communities/create-community-link";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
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
import { useShellUnread } from "./shell-unread";

function RailLink({
  href,
  label,
  accessibleName = label,
  current = false,
  children,
}: {
  href: string;
  label: string;
  accessibleName?: string;
  current?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLAnchorElement>(null);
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

  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger asChild>
        <Link
          ref={trigger}
          href={href}
          prefetch={false}
          aria-label={accessibleName}
          aria-current={current ? "location" : undefined}
          onPointerLeave={dismissOnPointerLeave}
          className={cn(
            "border-border bg-background hover:bg-secondary focus-visible:outline-ring relative flex size-(--community-rail-icon-size) items-center justify-center rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2",
            current &&
              "ring-foreground before:bg-foreground ring-1 before:absolute before:inset-y-2 before:-start-1 before:w-0.5 before:rounded-full",
          )}
        >
          {children}
        </Link>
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

export function CommunityRail({
  memberships,
  activeSlug,
}: {
  memberships: readonly HubMembershipSeed[];
  activeSlug: string;
}) {
  const t = useTranslations("redesign.communityRail");
  const shell = useTranslations("redesign.shell");
  const pathname = usePathname();
  const { communities: unread } = useShellUnread();
  const activeMemberships = usableMemberships(memberships);
  const currentIndex = activeMemberships.findIndex(
    ({ slug }) => slug === activeSlug,
  );
  const scrollport = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const list = scrollport.current;
    const current = list?.querySelector('[aria-current="location"]');
    if (!list || !current) return;

    const reveal = () => {
      if (!list.clientHeight) return;
      const viewport = list.getBoundingClientRect();
      const tile = current.getBoundingClientRect();
      const { scrollPaddingTop, scrollPaddingBottom } = getComputedStyle(list);
      const top = viewport.top + (parseFloat(scrollPaddingTop) || 0);
      const bottom = viewport.bottom - (parseFloat(scrollPaddingBottom) || 0);

      // Keep route changes and history restoration independent of the rail.
      if (tile.top < top) list.scrollTop += tile.top - top;
      else if (tile.bottom > bottom) list.scrollTop += tile.bottom - bottom;
    };
    reveal();

    const observer = new ResizeObserver(reveal);
    observer.observe(list);
    return () => observer.disconnect();
  }, [activeSlug, currentIndex, pathname]);

  return (
    <nav
      aria-label={t("navigation")}
      data-community-switch-rail=""
      className={cn(
        "border-border bg-muted/35 hidden flex-col border-e lg:flex",
        communityRailPosition,
      )}
    >
      <TooltipProvider>
        <CommunityRailScroll
          ref={scrollport}
          data-community-switch-scroll=""
          className="scroll-py-3 [scrollbar-gutter:stable]"
        >
          <div className="grid justify-items-center gap-2 px-1.5 py-3">
            {activeMemberships.map(({ slug, name, logoUrl }, index) => {
              const label = name ?? slug;
              const current = index === currentIndex;
              const hasUnread = !current && unread.has(slug);
              return (
                <RailLink
                  key={slug}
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
                </RailLink>
              );
            })}
          </div>
        </CommunityRailScroll>
        <div className="border-border grid shrink-0 justify-items-center gap-2 border-t px-2 py-3">
          <RailLink href={CREATE_COMMUNITY_HREF} label={t("create")}>
            <Plus className="size-5" aria-hidden />
          </RailLink>
          <RailLink href="/communities" label={t("discover")}>
            <Compass className="size-5" aria-hidden />
          </RailLink>
        </div>
      </TooltipProvider>
    </nav>
  );
}
