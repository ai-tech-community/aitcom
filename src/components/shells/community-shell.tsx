"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  ChevronDown,
  Compass,
  Ellipsis,
  House,
  PanelLeft,
  Plus,
  UserRound,
} from "lucide-react";
import { AitLogo } from "@/components/ait-logo";
import { CREATE_COMMUNITY_HREF } from "@/components/communities/create-community-link";
import type { CommunityIdentity } from "@/components/communities/community-identity";
import { ShellMain } from "@/components/page-main";
import { CommunityShellJoinContext } from "@/components/communities/extras/extra-action-context";
import {
  offersMembership,
  viewerJoinAction,
} from "@/server/communities/invite-policy";
import { CommunityActionsMenu } from "@/components/communities/community-actions-menu";
import { CommunityFrontDoor } from "@/components/communities/community-front-door";
import { JoinButton } from "@/components/communities/join-button";
import {
  OnboardingReminderProvider,
  OnboardingReminderRow,
} from "@/components/onboarding/onboarding-reminder";
import { useCommunityNavigation } from "@/components/communities/community-navigation";
import { CommunityThemeCover } from "@/components/communities/theme/community-theme-cover";
import { CommunityThemePreviewProvider } from "@/components/communities/theme/community-theme-preview";
import { CommunityThemeScope } from "@/components/communities/theme/community-theme-scope";
import { MessagesNavLink } from "@/components/inbox/messages-nav-link";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, usePathname } from "@/i18n/navigation";
import { searchCommunityNames } from "@/lib/communities/header-search";
import { cn } from "@/lib/utils";
import type {
  HubAuthUser,
  HubMembershipSeed,
} from "@/server/better-auth/hub-session";
import {
  CommunityFrame,
  communityContentPadding,
  communityRailPosition,
} from "./community-frame";
import { CommunityRail } from "./community-rail";
import { CommunityRailScroll } from "./community-rail-scroll";
import { CommunitySiteLinks } from "./community-site-links";
import {
  CommunityMark,
  CommunitySwitcher,
  CommunitySwitchList,
} from "./community-switcher";
import { useHubNavigation } from "./hub-navigation";
import { activeDestination, type ShellDestination } from "./navigation";
import { ShellHeader } from "./shell-header";
import {
  ShellDrawer,
  ShellNavGroups,
  ShellNavLink,
  ShellMobileNav,
  ShellMobileLabel,
  shellIconButton,
  shellMobileButton,
  shellActiveTab,
} from "./shell-navigation";
import { ShellUnreadBadge } from "./unread-badge";
import { useShellUnread } from "./shell-unread";

type CommunityShellProps = React.ComponentProps<typeof CommunityIdentity> & {
  user: HubAuthUser | null;
  memberships: readonly HubMembershipSeed[];
  retryMemberships?: () => void;
  showCover: boolean;
  frontDoor?: boolean;
  offerRoute?: boolean;
  children: ReactNode;
};

function SpaceGroup({
  title,
  items,
  active,
  pending,
  failed,
  retry,
  onNavigate,
  compact,
}: {
  title: string;
  items: readonly ShellDestination[];
  active?: ShellDestination;
  pending?: boolean;
  failed?: boolean;
  retry?: () => void;
  onNavigate?: () => void;
  compact: boolean;
}) {
  const t = useTranslations("common");
  const id = useId();
  if (!items.length && !pending && !failed) return null;

  return (
    <div
      role="group"
      aria-labelledby={id}
      className={cn("mt-4 space-y-0.5", compact && "lg:mt-3")}
    >
      <h2
        id={id}
        className="text-muted-foreground px-3 pb-1 text-xs font-semibold"
      >
        {title}
      </h2>
      {pending ? (
        <div
          role="status"
          aria-label={t("loading")}
          className="space-y-1 px-3 py-1"
        >
          <Skeleton className="h-7 w-4/5" />
          <Skeleton className="h-7 w-3/5" />
        </div>
      ) : null}
      {failed ? (
        <div role="status" className="px-3 text-sm">
          <p>{t("errorTitle")}</p>
          <button
            type="button"
            onClick={retry}
            className="focus-visible:ring-ring min-h-11 underline focus-visible:ring-2"
          >
            {t("retry")}
          </button>
        </div>
      ) : null}
      {items.map((item) => (
        <ShellNavLink
          key={item.href}
          item={item}
          active={active?.href === item.href}
          onNavigate={onNavigate}
          className={compact ? "min-h-12 lg:min-h-8" : "min-h-12 lg:min-h-9"}
        />
      ))}
    </div>
  );
}

export function CommunityShell({
  community,
  membershipStatus,
  memberRole,
  user,
  memberships,
  retryMemberships,
  showCover,
  frontDoor = false,
  offerRoute,
  children,
}: CommunityShellProps) {
  const t = useTranslations("redesign.shell");
  const rail = useTranslations("redesign.communityRail");
  const profile = useTranslations("communities.profile");
  const courses = useTranslations("redesign.classroom");
  const roles = useTranslations("communities.roles");
  const reels = useTranslations("communities.reels");
  const nav = useTranslations("nav");
  const pathname = usePathname();
  const { account, groups: hubGroups } = useHubNavigation(!!user);
  const identityHeading = useRef<HTMLHeadingElement>(null);
  const identityTrigger = useRef<HTMLButtonElement>(null);
  const canRead = community.viewerCanReadContent;
  const member = membershipStatus === "active";
  const {
    home,
    spaces,
    rooms,
    referrals,
    manage,
    spacesPending,
    roomsPending,
    spacesError,
    roomsError,
    refetchSpaces,
    refetchRooms,
  } = useCommunityNavigation({
    slug: community.slug,
    memberRole,
    allowed: canRead,
    signedIn: !!user,
    redesign: true,
  });

  const { rooms: unread } = useShellUnread();
  const roomLinks = rooms.map((room) => ({
    ...room,
    unread: room.membership === "active" ? unread.get(room.id) : undefined,
  }));
  const total = roomLinks.reduce(
    (count, room) => count + (room.unread ?? 0),
    0,
  );
  const roomUnreadLabel = t("unreadPosts", { count: total });
  const places = [...spaces, ...roomLinks];
  const destinations = [home, ...places, ...manage];
  const active = activeDestination(pathname, destinations);
  const invite = referrals[0];
  const homeActive = active === home;
  const firstSegment = pathname.slice(home.href.length).split("/")[1];
  const inSettings = firstSegment === "settings";
  const offersPage = offerRoute ?? firstSegment === "offers";
  const sectionLabels = {
    gallery: profile("gallery"),
    ideas: profile("ideas"),
    insights: profile("insights"),
    reels: reels("title"),
    rituals: profile("rituals"),
    match: profile("matching"),
    launchpad: profile("launchpad"),
    magazine: profile("magazine"),
    classroom: courses("courses"),
    members: profile("members"),
    spaces: t("rooms"),
  } as Record<string, string>;
  const section =
    active?.label ??
    (invite?.href === pathname ? invite.label : undefined) ??
    (offersPage ? profile("offers") : undefined) ??
    (canRead ? sectionLabels[firstSegment ?? ""] : undefined) ??
    t("communityPage");
  const identity = { name: community.name, logoUrl: community.logoUrl ?? null };
  const membership = {
    slug: community.slug,
    name: community.name,
    joinPolicy: community.joinPolicy,
    membershipStatus,
    memberRole,
  };
  const joinAction = viewerJoinAction({
    joinPolicy: community.joinPolicy,
    status: frontDoor ? community.viewerMembershipStatus : membershipStatus,
    role: memberRole,
  });
  const hasJoinAction = offersMembership(joinAction);
  const showsJoin = hasJoinAction || joinAction.kind === "pending";
  const hasJoinAccent = hasJoinAction && !offersPage;
  const joinVariant = offersPage ? "outline" : undefined;
  const focusIdentityAfterLeave = useRef(false);
  useEffect(() => {
    if (!member && focusIdentityAfterLeave.current) {
      focusIdentityAfterLeave.current = false;
      identityHeading.current?.focus();
    }
  }, [member]);

  function renderRailNavigation(onNavigate?: () => void) {
    return (
      <>
        <nav
          aria-label={t("communityNavigation")}
          className="space-y-1 px-3 py-3"
        >
          {user && !onNavigate ? <OnboardingReminderRow /> : null}
          <ShellNavLink
            item={home}
            active={homeActive}
            onNavigate={onNavigate}
            className={
              inSettings ? "min-h-12 lg:min-h-8" : "min-h-12 lg:min-h-9"
            }
          />
          <SpaceGroup
            title={t("communityGroup")}
            items={spaces}
            active={active}
            pending={spacesPending}
            failed={spacesError}
            retry={() => void refetchSpaces()}
            onNavigate={onNavigate}
            compact={inSettings}
          />
          <SpaceGroup
            title={t("spaces")}
            items={roomLinks}
            active={active}
            pending={roomsPending}
            failed={roomsError}
            retry={() => void refetchRooms()}
            onNavigate={onNavigate}
            compact={inSettings}
          />
          <SpaceGroup
            title={profile("manageGroup")}
            items={manage}
            active={active}
            onNavigate={onNavigate}
            compact={inSettings}
          />
        </nav>
        {onNavigate && user ? (
          <CommunitySwitchList
            className="border-border mt-3 border-t px-3 pt-3"
            memberships={memberships}
            activeSlug={community.slug}
            retryMemberships={retryMemberships}
            onNavigate={onNavigate}
          />
        ) : null}
        {onNavigate ? (
          <ShellNavLink
            item={{
              href: CREATE_COMMUNITY_HREF,
              label: rail("create"),
              icon: Plus,
            }}
            className="mx-3"
            onNavigate={onNavigate}
          />
        ) : null}
      </>
    );
  }

  function inviteAction(onNavigate?: () => void) {
    return invite ? (
      <ShellNavLink
        item={invite}
        active={pathname === invite.href}
        onNavigate={onNavigate}
        className="border-border border"
      />
    ) : null;
  }

  const sidebarUtilities =
    user || invite ? (
      <div className="border-border shrink-0 space-y-1 border-t p-3">
        {inviteAction()}
        {user ? (
          <CommunitySwitcher
            memberships={memberships}
            activeSlug={community.slug}
            retryMemberships={retryMemberships}
            fullWidth
          />
        ) : null}
      </div>
    ) : null;

  const spacesLabel = homeActive
    ? t("spaces")
    : t("spacesCurrent", { section });

  function renderHubNavigation(close: () => void) {
    return (
      <>
        <ShellNavGroups groups={hubGroups} onNavigate={close}>
          {user ? <OnboardingReminderRow /> : null}
        </ShellNavGroups>
        <CommunitySiteLinks onNavigate={close} />
      </>
    );
  }

  return (
    <CommunityThemePreviewProvider>
      <CommunityThemeScope themeId={community.themeId}>
        <OnboardingReminderProvider enabled={!!user}>
          <CommunityFrame compact={inSettings}>
            <ShellHeader
              className="col-span-full print:static"
              location={identity.name}
              section={section}
              destinations={destinations}
              account={account}
              user={user}
              communitySlug={community.slug}
              communityNames={searchCommunityNames([
                ...memberships,
                { communityId: community.id, name: community.name },
              ])}
              locationControl={
                <h1
                  className="min-w-0 outline-none"
                  ref={identityHeading}
                  tabIndex={-1}
                >
                  <IdentityMenu
                    identity={identity}
                    section={section}
                    role={member && memberRole ? roles(memberRole) : undefined}
                    membership={membership}
                    triggerRef={identityTrigger}
                    onLeft={() => {
                      focusIdentityAfterLeave.current = true;
                    }}
                    returnFocus={() =>
                      identityTrigger.current ?? identityHeading.current
                    }
                  />
                </h1>
              }
              leading={
                <Link
                  href="/"
                  aria-label={t("hub")}
                  title={t("hub")}
                  className="hover:bg-secondary focus-visible:ring-ring hidden min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md px-2 outline-none focus-visible:ring-2 focus-visible:ring-inset lg:flex"
                >
                  <AitLogo className="h-4 w-auto" aria-hidden />
                </Link>
              }
              trailing={
                <ShellDrawer
                  side="right"
                  title={t("hubNavigation")}
                  trigger={
                    <button
                      type="button"
                      className={cn(shellIconButton, "hidden lg:inline-flex")}
                      aria-label={t("hubNavigation")}
                    >
                      <Ellipsis className="size-5" aria-hidden />
                    </button>
                  }
                >
                  {renderHubNavigation}
                </ShellDrawer>
              }
            />
            <CommunityRail
              memberships={user ? memberships : []}
              activeSlug={community.slug}
              retryMemberships={user ? retryMemberships : undefined}
            />
            <aside
              data-community-rail=""
              className={cn(
                "border-border bg-muted/20 hidden min-w-0 flex-col border-e lg:flex",
                communityRailPosition,
              )}
            >
              {showsJoin && !frontDoor ? (
                <div className="shrink-0 px-4 pt-3">
                  <JoinButton
                    {...membership}
                    actionVariant={joinVariant}
                    focusAfterChange={identityHeading}
                    redesign
                  />
                </div>
              ) : null}
              <CommunityRailScroll
                data-community-rail-scroll=""
                className="scroll-pb-4"
              >
                {renderRailNavigation()}
                {inSettings && sidebarUtilities}
              </CommunityRailScroll>
              {!inSettings && sidebarUtilities}
            </aside>
            <ShellMain
              data-site-shell="community"
              id="shell-content"
              tabIndex={-1}
              className={cn(
                // Anchor absolutely positioned page controls to the content.
                "focus-visible:ring-ring relative min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-inset",
                communityContentPadding,
              )}
            >
              {showsJoin && !frontDoor ? (
                <div className="mb-4 lg:hidden [&_button]:min-h-11">
                  <JoinButton
                    {...membership}
                    actionVariant={joinVariant}
                    focusAfterChange={identityHeading}
                    redesign
                  />
                </div>
              ) : null}
              {showCover ? (
                <CommunityThemeCover
                  community={community}
                  showName={false}
                  className="mb-5 lg:mb-6"
                />
              ) : null}
              <CommunityShellJoinContext.Provider
                value={{ showsJoin, hasJoinAccent }}
              >
                {frontDoor && (
                  <CommunityFrontDoor
                    community={community}
                    memberRole={memberRole}
                    signedIn={!!user}
                    publicSpaces={spaces}
                    spacesPending={spacesPending}
                    focusAfterChange={identityHeading}
                  />
                )}
                {children}
              </CommunityShellJoinContext.Provider>
            </ShellMain>
            <ShellMobileNav label={t("mobileNavigation")}>
              <Link
                href={home.href}
                aria-current={homeActive ? "page" : undefined}
                className={cn(shellMobileButton, homeActive && shellActiveTab)}
              >
                <ShellMobileLabel icon={House} label={home.label} />
              </Link>
              <ShellDrawer
                title={t("communityNavigation")}
                footer={(close) => (
                  <>
                    {inviteAction(close)}
                    <ShellNavLink
                      item={
                        user
                          ? {
                              href: "/dashboard",
                              label: t("account"),
                              icon: UserRound,
                            }
                          : {
                              href: "/communities",
                              label: t("discover"),
                              icon: Compass,
                            }
                      }
                      onNavigate={close}
                    />
                  </>
                )}
                trigger={
                  <button
                    type="button"
                    className={cn(
                      shellMobileButton,
                      !homeActive && shellActiveTab,
                    )}
                    aria-label={
                      total ? `${spacesLabel}, ${roomUnreadLabel}` : spacesLabel
                    }
                  >
                    <ShellMobileLabel
                      icon={PanelLeft}
                      label={t("spaces")}
                      badge={
                        <ShellUnreadBadge
                          count={total}
                          label={roomUnreadLabel}
                        />
                      }
                    />
                  </button>
                }
              >
                {renderRailNavigation}
              </ShellDrawer>
              <MessagesNavLink presentation="bottom" signedIn={!!user} />
              <ShellDrawer
                side="right"
                title={nav("more")}
                trigger={
                  <button type="button" className={shellMobileButton}>
                    <ShellMobileLabel icon={Ellipsis} label={nav("more")} />
                  </button>
                }
              >
                {renderHubNavigation}
              </ShellDrawer>
            </ShellMobileNav>
          </CommunityFrame>
        </OnboardingReminderProvider>
      </CommunityThemeScope>
    </CommunityThemePreviewProvider>
  );
}

function IdentityMenu({
  identity,
  section,
  role,
  membership,
  triggerRef,
  onLeft,
  returnFocus,
}: {
  identity: { name: string; logoUrl: string | null };
  section: string;
  role?: string;
  membership: React.ComponentProps<typeof CommunityActionsMenu>;
  triggerRef?: React.Ref<HTMLButtonElement>;
  onLeft: () => void;
  returnFocus: () => HTMLElement | null;
}) {
  const t = useTranslations("redesign.shell");
  const [open, setOpen] = useState(false);

  const label = (
    <span className="flex min-w-0 flex-col gap-0.5 text-left">
      <span
        className="font-community-heading truncate text-sm leading-tight font-semibold"
        title={identity.name}
      >
        {identity.name}
      </span>
      <span
        className="text-muted-foreground text-xs leading-tight font-medium wrap-break-word lg:hidden"
        title={section}
      >
        {section}
      </span>
    </span>
  );

  if (!role) {
    return (
      <span className="flex min-h-11 min-w-0 items-center gap-2 px-2">
        <CommunityMark {...identity} />
        {label}
      </span>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          ref={triggerRef}
          title={t("communityIdentityMenu", { name: identity.name })}
          className="hover:bg-secondary focus-visible:ring-ring flex min-h-11 max-w-full min-w-11 items-center gap-2 rounded-md px-2 py-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-inset"
        >
          <CommunityMark {...identity} />
          {label}
          <ChevronDown
            className="text-muted-foreground size-3.5 shrink-0"
            aria-hidden
          />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        aria-label={t("communityIdentityMenu", { name: identity.name })}
        className="w-60 p-2 motion-reduce:animate-none"
      >
        <p className="text-muted-foreground px-3 py-2 text-sm">
          {t("yourRole", { role })}
        </p>
        <CommunityActionsMenu
          {...membership}
          onLeft={onLeft}
          returnFocusAfterLeave={returnFocus}
          onRowAction={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}
