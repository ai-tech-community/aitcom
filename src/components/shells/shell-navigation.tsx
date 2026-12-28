"use client";

import {
  useEffect,
  useId,
  useState,
  type KeyboardEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { ArrowUpRight, Lock, X, type LucideIcon } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/section-label";
import { ShellUnreadBadge } from "./unread-badge";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  activeDestination,
  type ShellDestination,
  type ShellNavGroup,
} from "./navigation";

export const shellIconButton =
  "focus-visible:ring-ring hover:bg-secondary inline-flex size-11 shrink-0 items-center justify-center rounded-md outline-none focus-visible:ring-2 focus-visible:ring-inset";

// Below 390px a label gets its full column: "Evenementen" would otherwise
// break in the middle of the word.
export const shellMobileButton =
  "focus-visible:ring-ring hover:bg-secondary flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-md p-1 text-center text-xs leading-tight font-medium max-[389px]:px-0 max-[389px]:tracking-tight outline-none focus-visible:ring-2 focus-visible:ring-inset";
export const shellActiveTab =
  "bg-secondary text-foreground font-semibold ring-1 ring-inset ring-foreground/50";

export function ShellMobileLabel({
  icon: Icon,
  label,
  badge,
}: {
  icon: LucideIcon;
  label: string;
  badge?: ReactNode;
}) {
  return (
    <>
      <span className="inline-flex items-center gap-1">
        <Icon className="size-5 shrink-0" aria-hidden />
        {badge}
      </span>
      <span data-shell-nav-label="" className="max-w-full wrap-break-word">
        {label}
      </span>
    </>
  );
}

export function ShellMobileNav({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <nav
      aria-label={label}
      data-shell-mobile-nav=""
      className="border-border bg-background fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 gap-1 border-t px-2 pb-[env(safe-area-inset-bottom)] max-[389px]:gap-x-0 max-[389px]:px-1 lg:hidden"
    >
      {children}
    </nav>
  );
}

export function ShellNavLink({
  item,
  active = false,
  onNavigate,
  className,
}: {
  item: ShellDestination;
  active?: boolean;
  onNavigate?: () => void;
  className?: string;
}) {
  const t = useTranslations("redesign.shell");
  const Icon = item.icon;
  const descriptionId = useId();
  const unread = item.unread ?? 0;
  const unreadLabel =
    unread > 0 ? t("unreadRoomMessages", { count: unread }) : null;
  const status = [item.locked ? t("lockedRoom") : null, unreadLabel].filter(
    Boolean,
  );

  return (
    <Link
      href={item.href}
      onNavigate={onNavigate}
      aria-label={
        status.length || item.description
          ? [item.label, ...status].join(", ")
          : undefined
      }
      aria-describedby={item.description ? descriptionId : undefined}
      aria-current={active ? "page" : undefined}
      className={cn(
        "focus-visible:ring-ring relative flex min-h-11 items-center gap-2.5 rounded-md px-3 py-1.5 text-sm leading-snug outline-none focus-visible:ring-2 focus-visible:ring-inset lg:min-h-9",
        active
          ? "bg-foreground/12 text-foreground before:bg-foreground font-bold before:absolute before:inset-y-2 before:left-1 before:w-[3px] before:rounded-full"
          : "text-foreground/75 hover:bg-secondary/60 hover:text-foreground font-medium",
        className,
      )}
    >
      {Icon ? <Icon className="size-4 shrink-0" aria-hidden /> : null}
      <span className="min-w-0 flex-1 wrap-break-word">
        {item.label}
        {item.description ? (
          <span
            id={descriptionId}
            className="text-muted-foreground block text-xs"
          >
            {item.description}
          </span>
        ) : null}
      </span>
      {item.locked ? <Lock className="size-3.5 shrink-0" aria-hidden /> : null}
      {unreadLabel ? (
        <ShellUnreadBadge count={unread} label={unreadLabel} />
      ) : null}
    </Link>
  );
}

export function verticalFocusIndex(
  { key, altKey, ctrlKey, metaKey }: KeyboardEvent<HTMLElement>,
  current: number,
  count: number,
) {
  if (current < 0 || altKey || ctrlKey || metaKey) return;
  switch (key) {
    case "ArrowDown":
      return (current + 1) % count;
    case "ArrowUp":
      return (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
  }
}

export function moveGroupFocus(event: KeyboardEvent<HTMLElement>) {
  const links = Array.from(
    event.currentTarget.querySelectorAll<HTMLAnchorElement>("a[href]"),
  );
  const current = links.findIndex((link) => link === event.target);
  const next = verticalFocusIndex(event, current, links.length);
  if (next === undefined) return;
  event.preventDefault();
  links[next]?.focus();
}

export function ShellNavGroups({
  groups,
  onNavigate,
  children,
  sidebar = false,
  activePath,
}: {
  groups: readonly ShellNavGroup[];
  onNavigate?: () => void;
  children?: ReactNode;
  sidebar?: boolean;
  activePath?: string;
}) {
  const pathname = usePathname();
  const active = activeDestination(
    activePath ?? pathname,
    groups.flatMap((group) => group.items),
  );
  const t = useTranslations("redesign.shell");

  return (
    <nav
      aria-label={t("hubNavigation")}
      className={sidebar ? "space-y-3" : "space-y-4"}
    >
      {children}
      {groups
        .filter((group) => group.items.length > 0)
        .map((group) => (
          <div
            key={group.label}
            className={sidebar ? "space-y-0.5" : "space-y-1"}
            onKeyDown={moveGroupFocus}
          >
            <SectionLabel as="h3" bordered={false} className="px-3 pb-1">
              {group.label}
            </SectionLabel>
            {group.items.map((item) => (
              <ShellNavLink
                key={item.href}
                item={item}
                active={active?.href === item.href}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        ))}
      <a
        href="https://github.com/ai-tech-community/aitcom"
        target="_blank"
        rel="noopener noreferrer"
        className="text-muted-foreground hover:text-foreground focus-visible:ring-ring flex min-h-11 items-center gap-2.5 rounded-md px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset"
      >
        <ArrowUpRight className="size-4" aria-hidden />
        {t("source")}
      </a>
    </nav>
  );
}

export function ShellDrawer({
  trigger,
  title,
  children,
  footer,
  side = "left",
}: {
  trigger: ReactElement;
  title: string;
  children: (close: () => void) => ReactNode;
  footer?: (close: () => void) => ReactNode;
  side?: "left" | "right";
}) {
  const t = useTranslations("common");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>{trigger}</SheetTrigger>
      <SheetContent
        side={side}
        showCloseButton={false}
        aria-describedby={undefined}
        className="h-dvh w-full max-w-88 gap-0 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] motion-reduce:animate-none motion-reduce:transition-none"
      >
        <div className="border-border flex shrink-0 items-center justify-between gap-2 border-b px-4 py-1">
          <SheetTitle className="min-w-0 flex-1 py-2 leading-snug wrap-break-word whitespace-normal">
            {title}
          </SheetTitle>
          <SheetClose asChild>
            <Button
              variant="ghost"
              className={shellIconButton}
              aria-label={t("close")}
            >
              <X className="size-5" aria-hidden />
            </Button>
          </SheetClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3">
          {children(close)}
        </div>
        {footer ? (
          <div className="border-border shrink-0 space-y-1 border-t p-3">
            {footer(close)}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
