"use client";

import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import {
  ChevronRight,
  Globe,
  LogOut,
  MessageSquare,
  UserRound,
} from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { LanguageSwitcher } from "@/components/language-switcher";
import { MessagesNavLink } from "@/components/inbox/messages-nav-link";
import { INBOX_LIST_ID, useInbox } from "@/components/inbox/inbox-provider";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { SectionLabel } from "@/components/ui/section-label";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { getInitials } from "@/lib/avatar";
import { clearAllPostDrafts } from "@/lib/post-drafts";
import { cn } from "@/lib/utils";
import { authClient } from "@/server/better-auth/client";
import type { HubAuthUser } from "@/server/better-auth/hub-session";
import {
  accountKeyboardNavItems,
  JOIN_HREF,
  keyboardNavItems,
} from "@/components/site-nav";
import type { ShellDestination } from "./navigation";
import { shellIconButton, ShellNavLink } from "./shell-navigation";
import { PageFinder } from "./page-finder";

const accountAction =
  "hover:bg-secondary focus-visible:ring-ring flex min-h-11 w-full items-center gap-2.5 rounded-md px-3 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset";

function AccountInboxAction({ onOpen }: { onOpen: () => void }) {
  const t = useTranslations("inbox");
  const { isListOpen } = useInbox();

  return (
    <button
      type="button"
      className={accountAction}
      aria-controls={isListOpen ? INBOX_LIST_ID : undefined}
      onClick={onOpen}
    >
      <MessageSquare className="size-4 shrink-0" aria-hidden />
      {t("title")}
    </button>
  );
}

function AccountMenu({
  user,
  links,
  itemDetail,
  utilities,
  hub,
}: {
  user: HubAuthUser | null;
  links: readonly ShellDestination[];
  itemDetail?: (item: ShellDestination) => ReactNode;
  utilities?: (close: () => void) => ReactNode;
  hub: boolean;
}) {
  const t = useTranslations("redesign.shell");
  const pathname = usePathname();
  const { openListWithFocus } = useInbox();
  const [open, setOpen] = useState(false);
  const openingInbox = useRef(false);
  useEffect(() => setOpen(false), [pathname]);
  const name =
    [user?.name?.trim(), user?.email].find((value) => value?.length) ??
    t("account");

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className={shellIconButton}
          aria-label={user ? t("account") : t("accountAndLanguage")}
          title={user ? t("account") : t("accountAndLanguage")}
        >
          {user ? (
            <Avatar className="size-7">
              {user.image ? <AvatarImage src={user.image} alt="" /> : null}
              <AvatarFallback className="bg-secondary text-foreground text-xs font-semibold">
                {getInitials(name)}
              </AvatarFallback>
            </Avatar>
          ) : hub ? (
            <Globe className="size-4" aria-hidden />
          ) : (
            <UserRound className="size-4" aria-hidden />
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="max-h-(--radix-popover-content-available-height) w-[min(17rem,calc(100vw-1.5rem))] overflow-y-auto p-2 motion-reduce:animate-none"
        aria-label={t("accountAndLanguage")}
        onCloseAutoFocus={(event) => {
          if (!openingInbox.current) return;
          openingInbox.current = false;
          event.preventDefault();
          openListWithFocus();
        }}
      >
        <SectionLabel bordered={false} className="px-3 pt-2 pb-1">
          {t("account")}
        </SectionLabel>
        {user ? (
          <p className="px-3 pb-2 text-sm font-semibold wrap-break-word">
            {name}
          </p>
        ) : null}
        {links.map((item) => (
          <Fragment key={item.href}>
            <ShellNavLink item={item} onNavigate={() => setOpen(false)} />
            {itemDetail?.(item)}
          </Fragment>
        ))}
        {user && !hub && (
          <AccountInboxAction
            onOpen={() => {
              openingInbox.current = true;
              setOpen(false);
            }}
          />
        )}
        {utilities?.(() => setOpen(false))}
        <div className="border-border mt-2 flex min-h-11 items-center gap-2 border-t px-3 pt-2">
          <Globe className="text-muted-foreground size-4" aria-hidden />
          <LanguageSwitcher compact />
        </div>
        {user ? (
          <button
            type="button"
            className={accountAction}
            onClick={() =>
              void authClient.signOut().then(() => {
                clearAllPostDrafts();
                window.location.reload();
              })
            }
          >
            <LogOut className="size-4 shrink-0" aria-hidden />
            {t("signOut")}
          </button>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

const shortcuts = keyboardNavItems();

export function ShellHeader({
  className,
  location,
  section,
  leading,
  locationControl,
  messagesCommunitySlug,
  showNotificationLabel,
  trailing,
  navigation,
  accountItemDetail,
  accountUtilities,
  destinations,
  account,
  user,
  communitySlug,
  communityNames,
  showGuestJoin = true,
  hub = false,
  landing = false,
}: {
  className?: string;
  location: string;
  section?: string;
  leading?: ReactNode;
  locationControl?: ReactNode;
  messagesCommunitySlug?: string;
  showNotificationLabel?: boolean;
  trailing?: ReactNode;
  navigation?: ReactNode;
  accountItemDetail?: (item: ShellDestination) => ReactNode;
  accountUtilities?: (close: () => void) => ReactNode;
  destinations: readonly ShellDestination[];
  account: readonly ShellDestination[];
  user: HubAuthUser | null;
  communitySlug?: string;
  communityNames?: ReadonlyMap<string, string>;
  showGuestJoin?: boolean;
  hub?: boolean;
  landing?: boolean;
}) {
  const t = useTranslations("redesign.shell");
  const nav = useTranslations("nav");
  const router = useRouter();
  const community = communitySlug !== undefined;
  const accountItems = user
    ? [
        ...account,
        { href: "/messages", label: nav("messages"), icon: MessageSquare },
      ]
    : [...account];
  const accountPaths = new Set(accountItems.map((item) => item.href));
  const searchable = [
    {
      label: t(community ? "communityPages" : "hubPages"),
      items: destinations.filter((item) => !accountPaths.has(item.href)),
    },
    { label: t("account"), items: accountItems },
  ];
  function onShortcut(event: KeyboardEvent<HTMLElement>) {
    // Single-letter shortcuts are scoped to focus in the header (WCAG 2.1.4).
    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.defaultPrevented
    )
      return;
    const target = event.target as HTMLElement;
    if (
      !event.currentTarget.contains(target) ||
      target.closest("input, select, textarea, [contenteditable]")
    )
      return;
    const key = event.key.toUpperCase();
    const href =
      shortcuts.find((item) => item.shortcut === key)?.href ??
      accountKeyboardNavItems(!!user).find((item) => item.shortcut === key)
        ?.href;
    if (href) {
      event.preventDefault();
      router.push(href);
    }
  }

  return (
    <header
      role="banner"
      onKeyDown={onShortcut}
      data-shell-header=""
      data-hub-header={hub ? "" : undefined}
      className={cn(
        "border-border bg-background z-40 border-b",
        !landing && "sticky top-0",
        className,
      )}
    >
      <a
        href="#shell-content"
        className="bg-foreground text-background sr-only focus:not-sr-only focus:absolute focus:z-50 focus:rounded-md focus:px-4 focus:py-3"
      >
        {t("skipContent")}
      </a>
      <div
        className={cn(
          "flex items-center justify-between gap-1",
          !hub && "px-2 sm:px-4",
          community ? "min-h-12 sm:gap-3" : "h-12 sm:gap-2 2xl:gap-3",
          hub &&
            !landing &&
            "hub-content-width mx-auto h-14 px-(--hub-content-gutter) lg:grid lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:gap-3",
          landing && "landing-width h-16 lg:h-18 lg:gap-4",
        )}
      >
        <div
          className={cn(
            "flex min-w-0 items-center gap-1.5 sm:gap-3",
            !community && !hub && "lg:max-w-[55%]",
          )}
        >
          {leading}
          <div
            className={cn(
              "flex min-w-0 items-center gap-x-2",
              hub && !locationControl && "max-xl:sr-only",
              community &&
                !locationControl &&
                "max-lg:flex-col max-lg:items-start max-lg:gap-y-0.5",
              hub &&
                section &&
                !locationControl &&
                "max-sm:flex-col max-sm:items-start max-sm:gap-y-0.5",
            )}
          >
            {locationControl ??
              (location && (
                <span
                  className={cn(
                    "max-w-full truncate text-xs leading-tight font-semibold lg:text-sm",
                    !community && !hub && "shrink-0",
                  )}
                  title={location}
                >
                  {location}
                </span>
              ))}
            {section && (locationControl || section !== location) ? (
              <div
                className={cn(
                  "flex min-w-0 items-center gap-2",
                  locationControl && "max-lg:hidden",
                )}
              >
                {community ? (
                  <span
                    className="text-muted-foreground hidden lg:inline"
                    aria-hidden
                  >
                    /
                  </span>
                ) : (
                  <ChevronRight
                    className="text-muted-foreground hidden size-3.5 shrink-0 sm:block"
                    aria-hidden
                  />
                )}
                <span
                  className={cn(
                    "block max-w-full truncate text-xs leading-tight lg:text-sm",
                    community
                      ? "text-foreground font-semibold lg:text-base"
                      : "text-muted-foreground font-medium",
                  )}
                  aria-live="polite"
                  title={section}
                >
                  {section}
                </span>
              </div>
            ) : null}
          </div>
        </div>
        {navigation}
        <div
          className={cn(
            "flex shrink-0 items-center gap-0.5",
            hub && "justify-self-end",
          )}
        >
          {landing && !user && showGuestJoin && (
            <>
              <Link
                href="/auth/signin"
                className={cn(
                  buttonVariants({ variant: "ghost" }),
                  "hidden min-h-11 whitespace-nowrap min-[360px]:inline-flex",
                )}
              >
                {nav("signIn")}
              </Link>
              <Button
                asChild
                variant="outline"
                className="min-h-11 shadow-none motion-reduce:transition-none"
              >
                <Link href={JOIN_HREF}>{nav("join")}</Link>
              </Button>
            </>
          )}
          <PageFinder
            iconOnly={landing}
            groups={searchable}
            communitySlug={communitySlug}
            communityName={location}
            communityNames={communityNames}
            signedIn={!!user}
          />
          {user ? (
            <>
              <NotificationBell
                compact
                signedIn
                showLabel={showNotificationLabel}
              />
              <MessagesNavLink
                presentation={landing ? "header" : "desktop"}
                signedIn
                contextCommunity={messagesCommunitySlug}
              />
            </>
          ) : !landing && !community && showGuestJoin ? (
            <>
              {hub && (
                <Link
                  href="/auth/signin"
                  className="hover:bg-secondary focus-visible:ring-ring inline-flex min-h-11 items-center rounded-md px-2 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2"
                >
                  {nav("signIn")}
                </Link>
              )}
              <Link
                href={JOIN_HREF}
                className={cn(
                  "focus-visible:ring-ring hover:bg-secondary inline-flex min-h-11 items-center rounded-md px-2.5 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-2",
                  hub && "border-border min-w-11 justify-center border",
                )}
              >
                {nav("join")}
              </Link>
            </>
          ) : null}
          {hub && !user && !landing ? (
            <div className="hidden lg:block">
              <AccountMenu
                user={user}
                links={account}
                hub
                itemDetail={accountItemDetail}
                utilities={accountUtilities}
              />
            </div>
          ) : user || !landing ? (
            <AccountMenu
              user={user}
              links={account}
              hub={hub}
              itemDetail={accountItemDetail}
              utilities={accountUtilities}
            />
          ) : null}
          {trailing}
        </div>
      </div>
    </header>
  );
}
