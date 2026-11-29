"use client";

import {
  HubBreadcrumb,
  useHubExtrasTrail,
} from "@/components/hub-extras/hub-extras-breadcrumb";
import type { ReactNode } from "react";
import { ShellMain } from "@/components/page-main";
import { useSearchParams } from "next/navigation";
import { MessagesHeaderIdentity } from "@/components/messages/messages-header-identity";
import {
  isMessagesPath,
  messageCommunitySlug,
} from "@/lib/communities/message-return";
import { AitLogo } from "@/components/ait-logo";
import { ArrowUpRight, Ellipsis } from "lucide-react";
import { useTranslations } from "next-intl";
import { useInitialAuthUser } from "@/components/auth/session-provider";
import { Link, usePathname } from "@/i18n/navigation";
import { searchCommunityNames } from "@/lib/communities/header-search";
import { cn } from "@/lib/utils";
import { authClient } from "@/server/better-auth/client";
import {
  documentAuthUser,
  type HubAuthUser,
  type HubMembershipSeed,
} from "@/server/better-auth/hub-session";
import { api } from "@/trpc/react";
import {
  OnboardingReminderProvider,
  OnboardingReminderRow,
} from "@/components/onboarding/onboarding-reminder";
import { MessagesNavLink } from "@/components/inbox/messages-nav-link";
import { SectionLabel } from "@/components/ui/section-label";
import { Skeleton } from "@/components/ui/skeleton";
import type { BuiltinSurface } from "@/server/communities/space-defaults";
import { CommunitySwitchList, usableMemberships } from "./community-switcher";
import { useHubNavigation } from "./hub-navigation";
import { activeDestination, type ShellDestination } from "./navigation";
import {
  CommunityFrame,
  communityContentPadding,
  communitySidebarClassName,
} from "./community-frame";
import { CommunityRail } from "./community-rail";
import { CommunityRailScroll } from "./community-rail-scroll";
import { CommunitySiteLinks } from "./community-site-links";
import { ShellHeader } from "./shell-header";
import {
  shellIconButton,
  shellActiveTab,
  shellMobileButton,
  ShellMobileNav,
  ShellMobileLabel,
  ShellDrawer,
  ShellNavGroups,
  ShellNavLink,
} from "./shell-navigation";

const localSurfaces: Partial<Record<string, BuiltinSurface>> = {
  "/events": "events",
  "/forum": "forum",
  "/ideas": "ideas",
  "/magazines": "magazine",
  "/members": "members",
};

function CommunityCounterparts({
  memberships,
  surface,
  onNavigate,
}: {
  memberships: readonly HubMembershipSeed[];
  surface: BuiltinSurface | "launchpad";
  onNavigate: () => void;
}) {
  const t = useTranslations("redesign.shell");
  const common = useTranslations("common");
  const rooms = api.useQueries((queries) =>
    surface === "launchpad"
      ? []
      : memberships.map(({ slug }) => queries.spaces.list({ slug })),
  );
  const items = memberships.flatMap((membership, index) => {
    const query = rooms[index];
    const local =
      surface === "launchpad"
        ? "launchpad"
        : !query?.isError
          ? query?.data?.find((item) => item.builtinSurface === surface)?.slug
          : undefined;

    return local
      ? [
          {
            href: `/communities/${membership.slug}/${local}`,
            label: membership.name ?? membership.slug,
            icon: ArrowUpRight,
          },
        ]
      : [];
  });
  const pending = rooms.some((query) => query.isPending);
  if (!pending && !items.length) return null;

  return (
    <div className="border-border mb-5 space-y-1 border-b pb-4">
      <SectionLabel as="h3" bordered={false} className="px-3 pb-1">
        {t("inYourCommunities")}
      </SectionLabel>
      {items.map((item) => (
        <ShellNavLink key={item.href} item={item} onNavigate={onNavigate} />
      ))}
      {pending ? (
        <div role="status" aria-label={common("loading")} className="px-3 py-2">
          <Skeleton className="h-7 w-2/3" />
        </div>
      ) : null}
    </div>
  );
}

export function HubShell({
  initialUser,
  initialMemberships,
  children,
  footer,
}: {
  initialUser: HubAuthUser | null;
  initialMemberships: readonly HubMembershipSeed[];
  children: ReactNode;
  footer?: ReactNode;
}) {
  const t = useTranslations("redesign.shell");
  const frame = useTranslations("redesign.hubFrame");
  const discussions = useTranslations("redesign.discussions");
  const legal = useTranslations("footer");
  const nav = useTranslations("nav");
  const auth = useTranslations("auth");
  const pathname = usePathname();
  const search = useSearchParams();
  const messagesPage = isMessagesPath(pathname);
  const fromCommunity = messagesPage
    ? messageCommunitySlug(search?.get("fromCommunity") ?? undefined)
    : undefined;
  const isAuthPage = pathname.startsWith("/auth/");
  const publishedUser = useInitialAuthUser();
  const { data: session } = authClient.useSession();
  const user = documentAuthUser(initialUser, publishedUser, session?.user);
  const membershipQuery = api.communities.getMyCommunities.useQuery(undefined, {
    enabled: !!user,
  });
  const memberships = membershipQuery.isError
    ? []
    : (membershipQuery.data ?? initialMemberships);
  const usable = user ? usableMemberships(memberships) : [];
  const retryMemberships =
    user && membershipQuery.isError
      ? () => void membershipQuery.refetch()
      : undefined;
  const {
    main,
    sidebarPages,
    account,
    groups: originalGroups,
    sidebarGroups,
  } = useHubNavigation(!!user);
  const activePath = pathname.startsWith("/claim/")
    ? "/agents"
    : pathname.startsWith("/investigations/startups/")
      ? "/startups"
      : pathname;
  const active = activeDestination(activePath, [...sidebarPages, ...account]);
  const counterpart =
    active?.href === "/launchpad"
      ? "launchpad"
      : localSurfaces[active?.href ?? ""];
  const contextualDestinations: ShellDestination[] = [
    { href: "/messages", label: nav("messages") },
    { href: "/privacy", label: legal("privacy") },
    { href: "/security", label: legal("security") },
    { href: "/terms", label: legal("terms") },
    { href: "/auth/signin", label: auth("signIn") },
    { href: "/auth/signup", label: auth("signUp") },
    { href: "/auth/forgot-password", label: auth("forgotPasswordTitle") },
    { href: "/auth/reset-password", label: auth("resetPasswordTitle") },
    { href: "/guides", label: t("guides") },
    { href: "/setup", label: t("setup") },
    { href: "/join", label: t("join") },
    { href: "/invite", label: t("join") },
  ];
  const contextual = activeDestination(pathname, contextualDestinations);
  const extrasTrail = useHubExtrasTrail(pathname);
  const mainSection = active ?? contextual;
  const sectionHref = mainSection?.href;
  // These routes own contextual navigation, including their resolved host,
  // selected hackathon tab, or return link.
  const hasPageTrail =
    pathname !== sectionHref &&
    (sectionHref === "/events" ||
      sectionHref === "/members" ||
      sectionHref === "/forum");
  const childLabels = {
    "/magazines": frame("publication"),
    "/events": frame("event"),
    "/members": frame("profile"),
    "/forum":
      pathname === "/forum/new"
        ? discussions("newThread")
        : frame("discussion"),
  };
  const childLabel = sectionHref
    ? childLabels[sectionHref as keyof typeof childLabels]
    : undefined;
  const trail =
    extrasTrail.length > 0
      ? extrasTrail
      : mainSection && childLabel && pathname !== sectionHref
        ? [mainSection, { label: childLabel }]
        : mainSection && sectionHref?.startsWith("/dashboard/")
          ? [{ href: "/dashboard", label: t("dashboard") }, mainSection]
          : mainSection
            ? [mainSection]
            : [];
  const membershipHomes = usable.map((membership) => ({
    href: `/communities/${membership.slug}`,
    label: membership.name ?? membership.slug,
  }));

  function hubNavigation(close?: () => void) {
    const descriptions = new Map(
      originalGroups.flatMap(({ items }) =>
        items.map(({ href, description }) => [href, description] as const),
      ),
    );
    const groups = close
      ? [
          {
            label: t("hub"),
            items: sidebarPages.filter(({ href }) => href === "/"),
          },
          ...sidebarGroups.map((group) => ({
            ...group,
            items: group.items.map((item) => ({
              ...item,
              description: descriptions.get(item.href),
            })),
          })),
          ...(!user ? [{ label: t("account"), items: account }] : []),
        ]
      : sidebarGroups;
    return (
      <>
        <ShellNavGroups
          groups={groups}
          onNavigate={close}
          sidebar
          activePath={activePath}
        >
          {close && user ? <OnboardingReminderRow /> : null}
        </ShellNavGroups>
        <CommunitySiteLinks
          onNavigate={close}
          showLanguage
          legalLabel={pathname === "/" ? frame("navigationLegal") : undefined}
          connectLabel={
            pathname === "/" ? frame("navigationConnect") : undefined
          }
        />
      </>
    );
  }

  function more(close: () => void) {
    return (
      <>
        {counterpart && usable.length > 0 ? (
          <CommunityCounterparts
            memberships={usable}
            surface={counterpart}
            onNavigate={close}
          />
        ) : null}
        {user ? (
          <CommunitySwitchList
            className="border-border mb-4 border-b pb-3"
            memberships={memberships}
            retryMemberships={retryMemberships}
            onNavigate={close}
          />
        ) : null}
        {hubNavigation(close)}
      </>
    );
  }

  return (
    <OnboardingReminderProvider enabled={!!user}>
      <CommunityFrame hub>
        <ShellHeader
          hub
          className="col-span-full print:static"
          location={trail[0]?.label ?? t("hub")}
          section={trail.length > 1 ? trail.at(-1)?.label : undefined}
          locationControl={
            messagesPage ? (
              <MessagesHeaderIdentity fromCommunity={fromCommunity} />
            ) : undefined
          }
          messagesCommunitySlug={fromCommunity}
          showNotificationLabel={messagesPage}
          communityNames={searchCommunityNames(usable)}
          user={user}
          showGuestJoin={!isAuthPage}
          destinations={[...sidebarPages, ...membershipHomes]}
          account={account}
          leading={
            <Link
              href="/"
              aria-label={t("hub")}
              className="hover:bg-secondary focus-visible:ring-ring flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md px-2 outline-none focus-visible:ring-2 focus-visible:ring-inset"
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
                  className={shellIconButton}
                  aria-label={t("hubNavigation")}
                  title={t("hubNavigation")}
                >
                  <Ellipsis className="size-5" aria-hidden />
                </button>
              }
            >
              {more}
            </ShellDrawer>
          }
        />
        <CommunityRail
          memberships={usable}
          allowCreate={!!user}
          retryMemberships={retryMemberships}
        />
        <aside data-hub-sidebar="" className={communitySidebarClassName}>
          <CommunityRailScroll
            className="scroll-pb-5 px-3 py-4"
            currentPath={activePath}
          >
            {hubNavigation()}
          </CommunityRailScroll>
        </aside>
        <ShellMain
          data-site-shell="hub"
          id="shell-content"
          tabIndex={-1}
          className={cn(
            "focus-visible:ring-ring relative min-w-0 outline-none focus-visible:ring-2 focus-visible:ring-inset",
            !messagesPage && communityContentPadding,
          )}
        >
          {!messagesPage && !hasPageTrail ? (
            <HubBreadcrumb trail={trail} />
          ) : null}
          {children}
        </ShellMain>
        {pathname === "/" && footer ? (
          <div className="min-w-0 lg:col-start-3">{footer}</div>
        ) : null}
        <ShellMobileNav label={t("hubNavigation")}>
          {main.slice(0, 2).map((item) =>
            item.icon ? (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active === item ? "page" : undefined}
                className={cn(
                  shellMobileButton,
                  active === item && shellActiveTab,
                )}
              >
                <ShellMobileLabel icon={item.icon} label={item.label} />
              </Link>
            ) : null,
          )}
          <MessagesNavLink
            presentation="bottom"
            signedIn={!!user}
            contextCommunity={fromCommunity}
          />
          <ShellDrawer
            side="right"
            title={t("hubNavigation")}
            trigger={
              <button type="button" className={shellMobileButton}>
                <ShellMobileLabel icon={Ellipsis} label={nav("more")} />
              </button>
            }
          >
            {more}
          </ShellDrawer>
        </ShellMobileNav>
      </CommunityFrame>
    </OnboardingReminderProvider>
  );
}
