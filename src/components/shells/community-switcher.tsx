"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Compass,
  LayoutGrid,
  X,
} from "lucide-react";
import { AitLogo } from "@/components/ait-logo";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { getInitials } from "@/lib/avatar";
import { cn } from "@/lib/utils";
import type { HubMembershipSeed } from "@/server/better-auth/hub-session";
import { useShellUnread } from "./shell-unread";
import { shellIconButton } from "./shell-navigation";

const switchLink =
  "hover:bg-secondary focus-visible:ring-ring flex min-h-11 min-w-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset";

export function usableMemberships(memberships: readonly HubMembershipSeed[]) {
  // The existing memberships reader demotes lapsed paid memberships.
  return memberships.filter((membership) => membership.status === "active");
}

export function CommunitySwitcher({
  memberships,
  retryMemberships,
  activeSlug,
  onNavigate,
  fullWidth = false,
}: {
  memberships: readonly HubMembershipSeed[];
  retryMemberships?: () => void;
  activeSlug?: string;
  onNavigate?: () => void;
  fullWidth?: boolean;
}) {
  const t = useTranslations("redesign.shell");
  const discovery = useTranslations("redesign.discovery");
  const roles = useTranslations("communities.roles");
  const common = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();
  const { communities: unreadCommunities } = useShellUnread();
  const [open, setOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const descriptionId = useId();
  const communities = usableMemberships(memberships);
  const ordered = [
    ...communities.filter(({ slug }) => slug !== activeSlug),
    ...communities.filter(({ slug }) => slug === activeSlug),
  ];

  useEffect(() => setOpen(false), [pathname]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={t("seeAllCommunities")}
          className={cn(
            "text-muted-foreground hover:bg-secondary hover:text-foreground focus-visible:ring-ring inline-flex min-h-11 shrink-0 items-center gap-1 rounded-md px-2 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset lg:min-h-8",
            fullWidth && "w-full justify-between gap-2 px-3 text-start text-sm",
          )}
        >
          {t(fullWidth ? "seeAllCommunities" : "seeAll")}
          <ChevronDown aria-hidden className="size-3.5 shrink-0" />
        </button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        showCloseButton={false}
        className="top-[max(1rem,env(safe-area-inset-top))] max-h-[calc(100dvh-2rem)] translate-y-0 gap-0 overflow-y-auto p-0 motion-reduce:animate-none sm:top-[12vh]"
        onOpenAutoFocus={(event) => {
          if (retryMemberships) return;
          event.preventDefault();
          input.current?.focus();
        }}
      >
        <div className="border-border flex items-center justify-between gap-2 border-b px-4">
          <DialogTitle>{t("switchCommunity")}</DialogTitle>
          <DialogClose asChild>
            <Button
              variant="ghost"
              className={shellIconButton}
              aria-label={common("close")}
            >
              <X className="size-5" aria-hidden />
            </Button>
          </DialogClose>
        </div>
        {retryMemberships ? (
          <div role="status" className="px-4 pt-3 text-sm">
            <p>{common("errorTitle")}</p>
            <Button
              variant="ghost"
              className="min-h-11"
              onClick={retryMemberships}
            >
              {common("retry")}
            </Button>
          </div>
        ) : (
          <Command
            label={t("searchCommunities")}
            className="bg-background h-auto rounded-none"
          >
            <CommandInput
              ref={input}
              placeholder={t("searchCommunities")}
              className="h-11 text-base sm:text-sm"
            />
            <CommandList className="max-h-[min(34dvh,20rem)] p-2">
              <CommandEmpty>
                {t(communities.length ? "noCommunityMatches" : "noMemberships")}
              </CommandEmpty>
              {ordered.map((item) => (
                <CommandItem
                  key={item.slug}
                  value={item.slug}
                  keywords={[item.name ?? item.slug]}
                  aria-label={item.name ?? item.slug}
                  aria-describedby={`${descriptionId}-${item.slug}`}
                  onSelect={() => {
                    setOpen(false);
                    onNavigate?.();
                    router.push(`/communities/${item.slug}`);
                  }}
                  className="data-[selected=true]:ring-foreground/70 min-h-11 cursor-pointer gap-3 px-2 py-2 ring-inset data-[selected=true]:ring-1"
                >
                  <CommunityMark
                    name={item.name ?? item.slug}
                    logoUrl={item.logoUrl}
                  />
                  <span className="min-w-0 flex-1 wrap-break-word">
                    {item.name ?? item.slug}
                  </span>
                  <span
                    id={`${descriptionId}-${item.slug}`}
                    className="flex shrink-0 items-center gap-2"
                  >
                    {item.role !== "member" ? (
                      <span className="text-muted-foreground text-xs">
                        {roles(item.role)}
                      </span>
                    ) : null}
                    {item.slug !== activeSlug &&
                    unreadCommunities.has(item.slug) ? (
                      <>
                        <CommunityUnreadDot />
                        <span className="sr-only">{t("unreadCommunity")}</span>
                      </>
                    ) : null}
                    {item.slug === activeSlug ? (
                      <>
                        <Check className="size-4" aria-hidden />
                        <span className="sr-only">{t("currentCommunity")}</span>
                      </>
                    ) : null}
                  </span>
                </CommandItem>
              ))}
            </CommandList>
          </Command>
        )}
        <div className="border-border space-y-1 border-t p-2">
          <DialogClose asChild>
            <Link
              href="/"
              onNavigate={onNavigate}
              aria-current={
                !activeSlug && pathname === "/" ? "page" : undefined
              }
              className={cn(
                switchLink,
                "border-border gap-3 border font-semibold",
              )}
            >
              <AitLogo className="h-3.5 w-8" aria-hidden />
              <span className="flex-1">{t("hub")}</span>
              <ArrowUpRight
                className="text-muted-foreground size-4"
                aria-hidden
              />
            </Link>
          </DialogClose>
          <div className="grid gap-1 sm:grid-cols-2">
            <DialogClose asChild>
              <Link
                href="/communities"
                onNavigate={onNavigate}
                aria-current={pathname === "/communities" ? "page" : undefined}
                className={switchLink}
              >
                <Compass
                  className="text-muted-foreground size-4 shrink-0"
                  aria-hidden
                />
                {discovery("title")}
              </Link>
            </DialogClose>
            <DialogClose asChild>
              <Link
                href="/dashboard/communities"
                onNavigate={onNavigate}
                aria-current={
                  pathname === "/dashboard/communities" ? "page" : undefined
                }
                className={switchLink}
              >
                <LayoutGrid
                  className="text-muted-foreground size-4 shrink-0"
                  aria-hidden
                />
                {t("myCommunities")}
              </Link>
            </DialogClose>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function CommunityUnreadDot() {
  return (
    <span
      aria-hidden
      className="bg-foreground size-1.5 shrink-0 rounded-full"
    />
  );
}

export function CommunityMark({
  name,
  logoUrl,
  className,
}: {
  name: string;
  logoUrl?: string | null;
  className?: string;
}) {
  return (
    <Avatar aria-hidden className={cn("size-7 shrink-0 rounded-md", className)}>
      {logoUrl ? (
        <AvatarImage src={logoUrl} alt="" className="object-cover" />
      ) : null}
      <AvatarFallback className="bg-secondary text-foreground rounded-md text-xs font-medium">
        {getInitials(name)}
      </AvatarFallback>
    </Avatar>
  );
}

export function CommunitySwitchList({
  memberships,
  activeSlug,
  retryMemberships,
  onNavigate,
  inline = false,
  shortcutLimit = inline ? 1 : 4,
  className,
}: {
  memberships: readonly HubMembershipSeed[];
  activeSlug?: string;
  retryMemberships?: () => void;
  onNavigate?: () => void;
  inline?: boolean;
  shortcutLimit?: number;
  className?: string;
}) {
  const t = useTranslations("redesign.shell");
  const { communities } = useShellUnread();
  const usable = usableMemberships(memberships);
  const current = usable.find(({ slug }) => slug === activeSlug);
  const others = usable.filter(({ slug }) => slug !== activeSlug);
  const shortcuts = (current ? [current, ...others] : others).slice(
    0,
    shortcutLimit,
  );

  const seeAll = (
    <CommunitySwitcher
      memberships={memberships}
      activeSlug={activeSlug}
      retryMemberships={retryMemberships}
      onNavigate={onNavigate}
    />
  );

  if (inline && usable.length === 0) {
    return <div className={cn(className, "hidden lg:block")}>{seeAll}</div>;
  }

  const Container = shortcuts.length ? "nav" : "div";
  return (
    <Container
      aria-label={shortcuts.length ? t("myCommunities") : undefined}
      className={cn(
        inline ? "flex min-w-0 items-center gap-0.5" : "space-y-0.5",
        className,
      )}
    >
      {inline ? null : (
        <div className="flex min-w-0 items-center justify-between gap-1">
          <h2 className="text-muted-foreground px-2 text-xs font-medium">
            {t("myCommunities")}
          </h2>
          {seeAll}
        </div>
      )}
      {shortcuts.map(({ slug, name, logoUrl }) => {
        const label = name ?? slug;
        const selected = slug === activeSlug;
        const unread = !selected && communities.has(slug);
        const shortcut = (
          <Link
            key={slug}
            href={`/communities/${slug}`}
            aria-label={
              unread ? t("communityUnread", { name: label }) : undefined
            }
            aria-current={selected ? "location" : undefined}
            onNavigate={onNavigate}
            className={cn(
              "hover:bg-secondary focus-visible:ring-ring flex min-h-11 min-w-0 items-center gap-2 rounded-md px-2 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset lg:min-h-9",
              inline && "relative max-lg:min-w-11 max-lg:justify-center",
            )}
          >
            {inline ? (
              <span className="lg:hidden">
                <CommunityMark name={label} logoUrl={logoUrl} />
              </span>
            ) : null}
            <span
              className={cn(
                "min-w-0 flex-1",
                inline
                  ? "sr-only lg:not-sr-only lg:truncate"
                  : "wrap-break-word",
              )}
            >
              {label}
            </span>
            {selected ? (
              <Check className="size-4 shrink-0" aria-hidden />
            ) : null}
            {unread ? (
              <span
                className={
                  inline
                    ? "max-lg:absolute max-lg:top-1 max-lg:right-1"
                    : "contents"
                }
              >
                <CommunityUnreadDot />
              </span>
            ) : null}
          </Link>
        );
        return inline ? (
          <TooltipProvider key={slug}>
            <Tooltip>
              <TooltipTrigger asChild>{shortcut}</TooltipTrigger>
              <TooltipContent
                side="bottom"
                className="max-w-64 wrap-break-word"
              >
                {label}
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          shortcut
        );
      })}
      {inline ? <div className="hidden lg:contents">{seeAll}</div> : null}
    </Container>
  );
}
