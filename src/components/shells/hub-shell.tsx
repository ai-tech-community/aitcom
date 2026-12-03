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
import { AIT_SOURCE_URL } from "@/components/site-links";
import { ArrowUpRight, Ellipsis, Menu } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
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
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { BuiltinSurface } from "@/server/communities/space-defaults";
import { usableMemberships } from "./community-switcher";
import { useHubNavigation } from "./hub-navigation";
import { activeDestination, type ShellDestination } from "./navigation";
import { HubTopMenu } from "./hub-top-menu";
import { HubLinksFooter } from "./hub-links-footer";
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
  moveGroupFocus,
} from "./shell-navigation";

const sectionIndexes = new Set([
  "/startups/insights",
  "/startups/ai-tools-list",
  "/news/stories",
  "/news/stories/drafts",
  "/news/stories/manage",
  "/collectors/about",
  "/blog/my-articles",
  "/investigations/awesome-ai-oss",
  "/investigations/awesome-ai-oss/insights",
  "/investigations/datacenters",
  "/investigations/datacenters/energy-growth",
  "/investigations/datacenters/market-power",
  "/investigations/datacenters/red-flags",
]);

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
}: {
  initialUser: HubAuthUser | null;
  initialMemberships: readonly HubMembershipSeed[];
  children: ReactNode;
}) {
  const t = useTranslations("redesign.shell");
  const frame = useTranslations("redesign.hubFrame");
  const slim = useTranslations("redesign.hubSlim");
  const discussions = useTranslations("redesign.discussions");
  const legal = useTranslations("footer");
  const nav = useTranslations("nav");
  const portfolio = useTranslations("portfolio");
  const auth = useTranslations("auth");
  const pathname = usePathname();
  const locale = useLocale();
  const landingCopy = useTranslations("redesign.landing");
  const search = useSearchParams();
  const dashboardPage =
    pathname === "/dashboard" || pathname.startsWith("/dashboard/");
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
  const {
    main,
    publicPages,
    accountDestinations,
    topLinks,
    topMenus,
    publicGroups,
    avatarItems,
  } = useHubNavigation(!!user);
  const landing = pathname === "/";
  const activePath = pathname.startsWith("/claim/")
    ? "/agents"
    : pathname.startsWith("/investigations/startups/")
      ? "/startups"
      : pathname;
  const active = activeDestination(activePath, [
    ...publicPages,
    ...accountDestinations,
  ]);
  const counterpart =
    active?.href === "/launchpad"
      ? "launchpad"
      : localSurfaces[active?.href ?? ""];
  const contextualDestinations: ShellDestination[] = [
    { href: "/messages", label: nav("messages") },
    { href: "/about", label: legal("about") },
    { href: "/contact", label: legal("contact") },
    { href: "/developers", label: legal("developers") },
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
  const blogArticle = extrasTrail.at(-1)?.key === "article";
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
    "/portfolio": portfolio("portfolio"),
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

  const utilityItems = [
    ...(user
      ? [
          { href: "/dashboard/communities", label: slim("yourCommunities") },
          { href: "/communities?create=1", label: slim("createCommunity") },
        ]
      : [
          { href: "/auth/signin", label: nav("signIn") },
          { href: "/auth/signup", label: nav("join") },
        ]),
  ];
  const [discoverGroup, ...drawerSections] = publicGroups;
  const drawerGroups = [
    { ...discoverGroup, items: [...discoverGroup.items, ...utilityItems] },
    ...drawerSections,
    ...(landing && !user
      ? [
          {
            label: t("account"),
            items: [
              {
                href: `/auth/signin?${new URLSearchParams({ redirect: `/${locale}/messages` })}`,
                label: nav("messages"),
              },
            ],
          },
        ]
      : []),
  ];

  function counterparts(close: () => void) {
    return counterpart && usable.length > 0 ? (
      <CommunityCounterparts
        memberships={usable}
        surface={counterpart}
        onNavigate={close}
      />
    ) : null;
  }

  function more(close: () => void) {
    return (
      <div
        onKeyDownCapture={(event) => {
          moveGroupFocus(event);
          if (event.defaultPrevented) event.stopPropagation();
        }}
      >
        {counterparts(close)}
        <ShellNavGroups
          groups={drawerGroups}
          onNavigate={close}
          activePath={activePath}
        >
          {user && <OnboardingReminderRow />}
        </ShellNavGroups>
        <CommunitySiteLinks
          onNavigate={close}
          showLanguage
          legalLabel={frame("navigationLegal")}
          connectLabel={frame("navigationConnect")}
        />
      </div>
    );
  }

  return (
    <OnboardingReminderProvider enabled={!!user}>
      <div
        data-app-frame={landing ? undefined : ""}
        data-hub-landing={landing ? "" : undefined}
        data-hub-frame=""
        className="flex min-h-dvh min-w-0 flex-col pb-(--shell-bottom-offset) print:block print:min-h-0 print:pb-0"
      >
        <ShellHeader
          hub
          landing={landing}
          className="print:static"
          location={
            landing
              ? ""
              : active?.href === "/startups/ai-tools-list"
                ? active.label
                : (trail[0]?.label ?? t("hub"))
          }
          section={
            trail.length > 1 && pathname !== "/startups/insights"
              ? trail.at(-1)?.label
              : undefined
          }
          locationControl={
            messagesPage ? (
              <MessagesHeaderIdentity fromCommunity={fromCommunity} />
            ) : blogArticle ? (
              <Link
                href="/blog"
                className="focus-visible:ring-ring inline-flex min-h-11 items-center rounded-sm text-sm font-semibold underline-offset-4 hover:underline focus-visible:ring-2"
              >
                {extrasTrail[0]?.label}
              </Link>
            ) : undefined
          }
          messagesCommunitySlug={fromCommunity}
          showNotificationLabel={messagesPage}
          communityNames={searchCommunityNames(usable)}
          user={user}
          showGuestJoin={!isAuthPage}
          destinations={[
            ...publicPages,
            ...membershipHomes,
            ...accountDestinations.filter(
              ({ href }) => href === "/dashboard/notifications",
            ),
          ]}
          account={avatarItems}
          accountItemDetail={({ href }) =>
            user &&
            membershipQuery.isError &&
            href === "/dashboard/communities" ? (
              <div role="status" className="px-3 pb-2">
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto min-h-11 px-0 text-left whitespace-normal underline underline-offset-4"
                  onClick={() => void membershipQuery.refetch()}
                >
                  {slim("retryMemberships")}
                </Button>
              </div>
            ) : null
          }
          navigation={
            <HubTopMenu
              links={topLinks}
              menus={topMenus}
              current={active?.href}
            />
          }
          accountUtilities={(close) => (
            <>
              {user && <OnboardingReminderRow />}
              {counterparts(close)}
              <ShellNavLink
                item={{
                  href: "/communities?create=1",
                  label: slim("createCommunity"),
                }}
                onNavigate={close}
              />
              <a
                href={AIT_SOURCE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="focus-visible:ring-ring hover:bg-secondary flex min-h-11 items-center gap-2.5 rounded-md px-3 text-sm focus-visible:ring-2"
              >
                <ArrowUpRight className="size-4" aria-hidden />
                {t("source")}
              </a>
              <CommunitySiteLinks
                onNavigate={close}
                legalLabel={slim("avatarLegal")}
                connectLabel={slim("avatarConnect")}
              />
            </>
          )}
          leading={
            <Link
              href="/"
              aria-label={landing ? landingCopy("homeLabel") : t("hub")}
              className="hover:bg-secondary focus-visible:ring-ring flex min-h-11 min-w-11 shrink-0 items-center justify-start gap-1.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-inset"
            >
              <AitLogo
                className={cn(
                  "h-4 w-auto",
                  landing && "h-5 sm:h-6 [&_circle]:fill-current",
                )}
                aria-hidden
              />
              {landing ? (
                <span className="hidden text-sm font-semibold tracking-tight sm:text-base md:inline">
                  {landingCopy("brand")}
                </span>
              ) : null}
            </Link>
          }
          trailing={
            <ShellDrawer
              side="right"
              title={t("hubNavigation")}
              trigger={
                <button
                  type="button"
                  className={cn(shellIconButton, "lg:hidden")}
                  aria-label={t("hubNavigation")}
                  title={t("hubNavigation")}
                >
                  <Menu className="size-5" aria-hidden />
                </button>
              }
            >
              {more}
            </ShellDrawer>
          }
        />
        {landing ? (
          children
        ) : (
          <>
            <ShellMain
              data-site-shell="hub"
              id="shell-content"
              tabIndex={-1}
              className={cn(
                "focus-visible:ring-ring relative w-full min-w-0 grow outline-none focus-visible:ring-2 focus-visible:ring-inset",
                !messagesPage &&
                  "hub-content-width mx-auto px-(--hub-content-gutter) py-5 sm:py-7",
              )}
            >
              {!messagesPage &&
              extrasTrail.at(-1)?.key !== "company" &&
              !blogArticle &&
              !dashboardPage &&
              !hasPageTrail &&
              !sectionIndexes.has(pathname) ? (
                <HubBreadcrumb trail={trail} />
              ) : null}
              {children}
            </ShellMain>
            <HubLinksFooter groups={publicGroups} />
          </>
        )}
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
      </div>
    </OnboardingReminderProvider>
  );
}
