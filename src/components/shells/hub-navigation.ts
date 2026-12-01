"use client";

import { useTranslations } from "next-intl";
import {
  Bell,
  BookMarked,
  BookOpen,
  BriefcaseBusiness,
  Bot,
  CalendarDays,
  CalendarCheck,
  ClipboardList,
  Compass,
  CreditCard,
  FlaskConical,
  Folders,
  House,
  Gauge,
  Handshake,
  Inbox,
  Layers,
  Lightbulb,
  MessagesSquare,
  UsersRound,
  ListChecks,
  Newspaper,
  PenLine,
  RadioTower,
  Rocket,
  Settings,
  Sprout,
  UserRoundCog,
  UserRound,
  UserRoundPlus,
  Wrench,
} from "lucide-react";
import {
  JOIN_HREF,
  NAV_BAR,
  SPONSORS_LINK,
  keyboardNavItems,
  type NavItem,
} from "@/components/site-nav";
import type { ShellDestination, ShellNavGroup } from "./navigation";

const primary = [
  ["/communities", Compass],
  ["/events", CalendarDays],
  ["/magazines", BookOpen],
  ["/launchpad", Rocket],
  ["/jobs", BriefcaseBusiness],
  ["/news", Newspaper],
  ["/investigations", FlaskConical],
] as const;

export function useHubNavigation(signedIn: boolean) {
  const t = useTranslations("redesign.shell");
  const hub = useTranslations("redesign.hubFrame");
  const slim = useTranslations("redesign.hubSlim");
  const nav = useTranslations("nav");
  const portfolio = useTranslations("portfolio");
  const hubHome = { href: "/", label: t("home"), exact: true, icon: House };
  const destinations = keyboardNavItems();
  const main: ShellDestination[] = primary.map(([href, icon]) => {
    const key = destinations.find((item) => item.href === href)?.key;
    return {
      href,
      icon,
      label: key && key !== "explore" ? nav(key) : t("discover"),
    };
  });
  const other = destinations
    .filter(({ href }) => !primary.some(([path]) => path === href))
    .map(({ href, key }) => ({ href, label: nav(key) }));
  const account: ShellDestination[] = signedIn
    ? [
        {
          href: "/portfolio/me",
          label: portfolio("myPortfolio"),
          icon: Folders,
        },
        { href: "/dashboard", label: t("dashboard"), icon: Gauge },
        {
          href: "/dashboard/communities",
          label: t("myCommunities"),
          icon: Layers,
        },
        {
          href: "/dashboard/events",
          label: t("myEvents"),
          icon: CalendarCheck,
        },
        {
          href: "/dashboard/notifications",
          label: t("notifications"),
          icon: Bell,
        },
        { href: "/dashboard/settings", label: t("settings"), icon: Settings },
        { href: "/dashboard/payments", label: t("payments"), icon: CreditCard },
        {
          href: "/dashboard/onboarding",
          label: t("onboardingQuestions"),
          icon: ListChecks,
        },
        { href: "/dashboard/agent", label: nav("myAgent"), icon: UserRoundCog },
        {
          href: "/dashboard/jobs",
          label: t("jobTracker"),
          icon: ClipboardList,
        },
      ]
    : [
        { href: "/auth/signin", label: nav("signIn"), icon: UserRound },
        { href: JOIN_HREF, label: nav("join"), icon: UserRoundPlus },
      ];
  const pages = [hubHome, ...main, ...other];
  const collectors = {
    href: "/collectors/about",
    label: hub("collectors"),
    icon: RadioTower,
  };
  const collectorsDesk = {
    href: "/dashboard/collectors",
    label: hub("myCollectors"),
    icon: Folders,
  };
  const messages = {
    href: "/messages",
    label: nav("messages"),
    icon: Inbox,
  };
  const publicPages = [...pages, collectors];
  const accountDestinations = signedIn
    ? [messages, ...account, collectorsDesk]
    : [];
  const byPath = new Map(publicPages.map((item) => [item.href, item]));
  function destination(href: string, icon?: ShellDestination["icon"]) {
    const item = byPath.get(href)!;
    return icon ? { ...item, icon } : item;
  }
  const navKeys = new Map(destinations.map(({ href, key }) => [href, key]));
  function menuItem(href: string, icon?: ShellDestination["icon"]) {
    return {
      ...destination(href, icon),
      description: nav(`descriptions.${navKeys.get(href)!}`),
    };
  }
  const topLinks = [
    destination("/communities"),
    destination("/events"),
    destination("/magazines"),
  ];
  const peopleLinks = [
    menuItem("/members", UsersRound),
    menuItem("/forum", MessagesSquare),
  ];
  const publicReadMenu = {
    label: hub("read"),
    items: [
      menuItem("/news"),
      menuItem("/investigations"),
      menuItem("/blog", PenLine),
      menuItem("/ideas", Lightbulb),
      menuItem("/agents", Bot),
      {
        ...destination("/sponsors", Handshake),
        description: slim("sponsorsDescription"),
      },
      { ...collectors, description: slim("collectorsDescription") },
    ],
  };
  const workMenu = {
    label: hub("work"),
    items: [
      menuItem("/portfolio", Folders),
      menuItem("/jobs"),
      menuItem("/startups", Sprout),
      menuItem("/startups/ai-tools-list", Wrench),
      menuItem("/roles", BookMarked),
      menuItem("/launchpad"),
    ],
  };
  const topMenus: ShellNavGroup[] = [
    {
      ...publicReadMenu,
      items: [...publicReadMenu.items, ...peopleLinks],
    },
    workMenu,
  ];
  const publicGroups = [
    {
      label: t("discover"),
      items: [hubHome, ...topLinks, ...peopleLinks],
    },
    publicReadMenu,
    workMenu,
  ] as const satisfies readonly ShellNavGroup[];
  const avatarItems = signedIn
    ? [
        ...account.filter(({ href }) => href !== "/dashboard/notifications"),
        collectorsDesk,
      ].map((item) =>
        item.href === "/dashboard/communities"
          ? { ...item, label: slim("yourCommunities") }
          : item,
      )
    : account;
  const drawerDestination = (item: NavItem) => ({
    href: item.href,
    label: nav(item.key),
    description: nav(`descriptions.${item.key}`),
    exact: item.href === "/communities",
  });
  const groups: ShellNavGroup[] = [
    {
      label: t("hub"),
      items: [
        hubHome,
        ...NAV_BAR.flatMap((entry) =>
          entry.type === "link"
            ? [{ href: entry.href, label: nav(entry.key) }]
            : [],
        ),
        { href: SPONSORS_LINK.href, label: nav(SPONSORS_LINK.key) },
      ],
    },
    ...NAV_BAR.flatMap((entry) =>
      entry.type === "group"
        ? [
            {
              label: nav(`groups.${entry.key}`),
              items: entry.items.map(drawerDestination),
            },
          ]
        : [],
    ),
    { label: t("account"), items: account },
  ];

  return {
    main,
    pages,
    account,
    groups,
    topLinks,
    topMenus,
    publicGroups,
    avatarItems,
    publicPages,
    accountDestinations,
  };
}
