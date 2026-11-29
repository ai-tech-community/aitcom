"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Search,
  Settings2,
  Shield,
  Users,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { SectionLabel } from "@/components/ui/section-label";
import { cn } from "@/lib/utils";
import {
  settingsSearchActions,
  settingsSearchIndex,
} from "./settings-search-index";
import { magazineSettingsPath } from "@/lib/magazines/paths";

interface SettingsSidebarProps {
  slug: string;
  memberRole: "owner" | "admin" | "moderator" | "member";
  communityName?: string;
  hasMagazine?: boolean;
  canReviewJoinRequests?: boolean;
}

type SettingsSectionKey = keyof typeof settingsSearchIndex;

const customLabels = {
  acquire: "acquire",
  autonomy: "autonomy",
  invites: "invites",
  links: "links",
  rules: "rules",
  topics: "topics",
  refunds: "refunds",
  deleteMagazine: "deleteMagazine",
} as const;

type LegacySectionKey = Exclude<
  SettingsSectionKey,
  "refunds" | "deleteMagazine"
>;

interface NavItem {
  key: SettingsSectionKey;
  href: string;
  ownerOnly?: boolean;
}

const settingsGroups = {
  community: ["general", "themes", "integrations", "spaces"],
  people: ["members", "matching", "invites", "rules"],
  publishing: [
    "newsSources",
    "topics",
    "links",
    "classroom",
    "magazine",
    "broadcast",
  ],
  operations: ["autonomy", "acquire", "payments", "refunds"],
  danger: ["ownership", "deleteMagazine"],
} as const satisfies Record<string, readonly SettingsSectionKey[]>;

export function SettingsSidebar({
  slug,
  memberRole,
  communityName,
  hasMagazine,
  canReviewJoinRequests = false,
}: SettingsSidebarProps) {
  const t = useTranslations("communities.settings.sidebar");
  const copy = useTranslations("redesign.adminSettings");
  const pathname = usePathname();

  const basePath = `/communities/${slug}/settings`;
  const redesigned = isOpenCommunitiesEnabled();
  const integrations: NavItem = {
    key: "integrations",
    href: `${basePath}/integrations`,
    ownerOnly: true,
  };

  const items: NavItem[] = [
    { key: "general", href: `${basePath}/general` },
    { key: "themes", href: `${basePath}/themes` },
    { key: "spaces", href: `${basePath}/spaces` },
    { key: "members", href: `${basePath}/members` },
    { key: "matching", href: `${basePath}/matching` },
    { key: "invites", href: `${basePath}/invites` },
    { key: "rules", href: `${basePath}/rules` },
    { key: "newsSources", href: `${basePath}/news` },
    { key: "topics", href: `${basePath}/topics` },
    { key: "links", href: `${basePath}/links` },
    { key: "classroom", href: `${basePath}/classroom` },
    { key: "magazine", href: magazineSettingsPath(slug) },
    { key: "broadcast", href: `${basePath}/broadcast` },
    { key: "autonomy", href: `${basePath}/autonomy` },
    { key: "acquire", href: `${basePath}/acquire` },
    integrations,
    { key: "payments", href: `${basePath}/payments`, ownerOnly: true },
    { key: "ownership", href: `${basePath}/ownership`, ownerOnly: true },
  ];

  const visibleItems = items.filter(
    (item) => !item.ownerOnly || memberRole === "owner",
  );

  if (redesigned) {
    const shortcuts: NavItem[] = [];
    if (memberRole === "owner") {
      shortcuts.push({
        key: "refunds",
        href: `${basePath}/payments?setting=sales-heading`,
        ownerOnly: true,
      });
    }
    if (hasMagazine && (memberRole === "owner" || memberRole === "admin")) {
      shortcuts.push({
        key: "deleteMagazine",
        href: `${magazineSettingsPath(slug)}?setting=magazine-delete:magazine-settings-form`,
      });
    }
    const destinations = [...visibleItems, ...shortcuts];
    const groups = Object.entries(settingsGroups)
      .map(([group, keys]) => ({
        key: group as keyof typeof settingsGroups,
        items: keys.flatMap((key) =>
          destinations.filter((item) => item.key === key),
        ),
      }))
      .filter(({ items }) => items.length > 0);
    const view = {
      groups,
      label: (key: SettingsSectionKey) =>
        Object.hasOwn(customLabels, key)
          ? copy(`labels.${customLabels[key as keyof typeof customLabels]}`)
          : t(key as LegacySectionKey),
    };

    if (pathname === basePath) {
      return (
        <SettingsDirectory
          {...view}
          role={memberRole}
          name={communityName}
          canReviewJoinRequests={canReviewJoinRequests}
        />
      );
    }

    return <SettingsRail {...view} basePath={basePath} pathname={pathname} />;
  }

  return (
    <>
      {/* Desktop sidebar */}
      <nav className="hidden w-48 shrink-0 space-y-1 @3xl:sticky @3xl:top-24 @3xl:block @3xl:self-start">
        {visibleItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.key}
              href={item.href as never}
              className={cn(
                "block rounded-md px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
              )}
            >
              {t(item.key as LegacySectionKey)}
            </Link>
          );
        })}
      </nav>

      {/* Mobile horizontal tabs */}
      <nav className="flex gap-1 overflow-x-auto border-b pb-2 @3xl:hidden">
        {visibleItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.key}
              href={item.href as never}
              className={cn(
                "rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors",
                isActive
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t(item.key as LegacySectionKey)}
            </Link>
          );
        })}
      </nav>
    </>
  );
}

type SettingsView = {
  groups: { key: keyof typeof settingsGroups; items: NavItem[] }[];
  label: (key: SettingsSectionKey) => string;
};

const groupIcons = {
  community: Settings2,
  people: Users,
  publishing: BookOpen,
  operations: Shield,
  danger: AlertTriangle,
};

const rowLink =
  "focus-visible:outline-ring rounded-sm focus-visible:outline-2 focus-visible:-outline-offset-2";

function SettingsRail({
  groups,
  label,
  basePath,
  pathname,
}: SettingsView & { basePath: string; pathname: string }) {
  const t = useTranslations("redesign.adminSettings");
  const current = groups
    .flatMap(({ items }) => items)
    .find(({ href }) => pathname === href);
  const activeLink = useRef<HTMLAnchorElement>(null);
  const scrollArea = useRef<HTMLDivElement>(null);
  const danger = groups.find(({ key }) => key === "danger");

  useEffect(() => {
    const link = activeLink.current;
    const nav = scrollArea.current;
    if (!link || !nav?.contains(link) || !link.getClientRects().length) return;
    const viewport = nav.getBoundingClientRect();
    const row = link.getBoundingClientRect();
    if (row.bottom > viewport.bottom)
      nav.scrollTop += row.bottom - viewport.bottom + 8;
    if (row.top < viewport.top) nav.scrollTop += row.top - viewport.top - 8;
  }, [pathname]);

  function renderGroup({ key, items }: SettingsView["groups"][number]) {
    const isDanger = key === "danger";
    return (
      <div key={key}>
        <SectionLabel
          bordered={false}
          className={cn(
            "mb-1 px-2 tracking-normal",
            isDanger && "text-destructive",
          )}
        >
          {t(`groups.${key}`)}
        </SectionLabel>
        <ul>
          {items.map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <li key={item.key}>
                <Link
                  href={item.href}
                  scroll={!item.href.includes("?setting=")}
                  aria-current={active ? "page" : undefined}
                  ref={active ? activeLink : undefined}
                  className={cn(
                    rowLink,
                    "flex min-h-7 items-center px-2 py-1 text-sm",
                    active && "bg-secondary font-semibold",
                    isDanger
                      ? "text-destructive hover:bg-secondary/50"
                      : active
                        ? "text-foreground"
                        : "text-muted-foreground hover:bg-secondary/50 hover:text-foreground",
                  )}
                >
                  {label(item.key)}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  return (
    <nav
      aria-label={t("title")}
      className="min-w-0 @3xl:sticky @3xl:top-[calc(var(--shell-top-offset)+var(--shell-header-border)+1rem)] @3xl:flex @3xl:h-[calc(100dvh-var(--shell-top-offset)-var(--shell-header-border)-var(--shell-bottom-offset)-2rem)] @3xl:w-40 @3xl:shrink-0 @3xl:flex-col @3xl:self-start"
    >
      <div className="border-border flex shrink-0 items-center justify-between gap-3 border-b @3xl:border-b-0">
        <Link
          href={basePath}
          className={cn(
            rowLink,
            "hover:text-foreground text-muted-foreground flex min-h-11 items-center gap-2 text-sm font-medium",
          )}
        >
          <ArrowLeft className="size-4 shrink-0 rtl:rotate-180" aria-hidden />
          {t("allSettings")}
        </Link>
        {current && (
          <span className="text-foreground text-end text-sm font-semibold @3xl:hidden">
            {label(current.key)}
          </span>
        )}
      </div>
      <div
        ref={scrollArea}
        className="hidden min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain py-1 [scrollbar-width:thin] @3xl:block"
      >
        {groups.filter(({ key }) => key !== "danger").map(renderGroup)}
      </div>
      {danger && (
        <div className="border-border hidden shrink-0 border-t pt-2 @3xl:block">
          {renderGroup(danger)}
        </div>
      )}
    </nav>
  );
}

function searchWords(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

function matchWord(word: string, terms: string[], exact: boolean) {
  const [normalized] = searchWords(word);
  return (
    !!normalized &&
    terms.some((term) =>
      exact ? normalized === term : normalized.startsWith(term),
    )
  );
}

function matchedWords(value: string, terms: string[], exact: boolean) {
  return (value.match(/[\p{L}\p{N}\p{M}]+/gu) ?? [])
    .filter((word) => matchWord(word, terms, exact))
    .join(" ");
}

function highlight(value: string, terms: string[], exact: boolean) {
  return value.split(/([\p{L}\p{N}\p{M}]+)/u).map((part, index) =>
    matchWord(part, terms, exact) ? (
      <mark
        key={index}
        className="bg-secondary text-foreground rounded-sm underline decoration-current underline-offset-2"
      >
        {part}
      </mark>
    ) : (
      part
    ),
  );
}

const keywordSections = {
  general: "general",
  themes: "themes",
  spaces: "spaces",
  members: "members",
  payments: "payments",
} as const;

function SettingsDirectory({
  groups,
  label,
  name,
  role,
  canReviewJoinRequests,
}: SettingsView & {
  name?: string;
  role: SettingsSidebarProps["memberRole"];
  canReviewJoinRequests: boolean;
}) {
  const t = useTranslations("redesign.adminSettings");
  const roles = useTranslations("communities.roles");
  const fieldLabel = useTranslations();
  const searchId = useId();
  const searchField = useRef<HTMLInputElement>(null);
  const resultList = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const terms = searchWords(query);
  const searching = query.trim().length > 0;

  function clearSearch() {
    setQuery("");
    searchField.current?.focus();
  }

  function findResults(exact: boolean) {
    if (!terms.length) return [];
    const matches = (value: string) => {
      const words = searchWords(value);
      return terms.every((term) =>
        words.some((word) => (exact ? word === term : word.startsWith(term))),
      );
    };

    return groups.flatMap(({ key, items }) =>
      items.flatMap((item) => {
        const title = label(item.key);
        const group = t(`groups.${key}`);
        const description = t(`destinations.${item.key}`);
        const keywords = Object.hasOwn(keywordSections, item.key)
          ? t(`keywords.${item.key as keyof typeof keywordSections}`)
          : "";
        const actions =
          settingsSearchActions[
            item.key as keyof typeof settingsSearchActions
          ] ?? [];
        const actionResults = actions.flatMap(([message, target, aliases]) => {
          if (target === "member-pending-tab" && !canReviewJoinRequests)
            return [];
          const action = t(message);
          const actionTitle = t("searchResultTitle", { action, page: title });
          const synonyms = aliases ? t(aliases) : "";
          if (!matches(`${actionTitle} ${synonyms}`) || matches(title))
            return [];
          return [
            {
              ...item,
              href: `${item.href}?setting=${target}`,
              title: actionTitle,
              description,
              group,
              matched: matchedWords(synonyms, terms, exact),
            },
          ];
        });
        if (actionResults.length) return actionResults;
        const fields = settingsSearchIndex[item.key].flatMap(
          ([message, id, fallback]) => {
            const field = fieldLabel(message);
            return matches(field) ||
              (!matches(title) && matches(`${title} ${field}`))
              ? [
                  {
                    ...item,
                    href: `${item.href}?setting=${id}${fallback ? `:${fallback}` : ""}`,
                    title: t("searchResultTitle", {
                      action: field,
                      page: title,
                    }),
                    description,
                    group,
                    matched: "",
                  },
                ]
              : [];
          },
        );
        if (fields.length) return fields;
        return matches(`${title} ${description} ${group} ${keywords}`)
          ? [
              {
                ...item,
                title,
                description,
                group,
                matched: matchedWords(keywords, terms, exact),
              },
            ]
          : [];
      }),
    );
  }

  const exactResults = findResults(true);
  const results = exactResults.length ? exactResults : findResults(false);

  function onSearchKey(event: KeyboardEvent) {
    if (
      event.nativeEvent.isComposing ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey
    )
      return;
    if (
      event.key === "Escape" &&
      event.target instanceof HTMLElement &&
      resultList.current?.contains(event.target)
    ) {
      event.preventDefault();
      searchField.current?.focus();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;
    const links = Array.from(resultList.current?.querySelectorAll("a") ?? []);
    const current = links.findIndex((link) => link === event.target);
    if (!links.length || (current < 0 && event.target !== searchField.current))
      return;
    if (event.key === "Enter") {
      if (current >= 0) return;
      event.preventDefault();
      links[0]?.click();
      return;
    }
    event.preventDefault();
    const next =
      event.key === "ArrowDown"
        ? (current + 1) % links.length
        : current < 1
          ? links.length - 1
          : current - 1;
    links[next]?.focus();
  }

  const danger = groups.find(({ key }) => key === "danger");
  const columns = [
    groups.filter(({ key }) => key === "community" || key === "publishing"),
    groups.filter(({ key }) => key === "people" || key === "operations"),
  ];

  return (
    <div className="mx-auto w-full max-w-5xl" onKeyDown={onSearchKey}>
      <header className="border-border space-y-3 border-b pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-community-heading text-3xl font-semibold tracking-tight @xl:text-4xl">
              {t("title")}
            </h2>
            {name && (
              <p dir="auto" className="text-muted-foreground mt-1 text-sm">
                {name}
              </p>
            )}
          </div>
          <Badge variant="outline" className="mt-1">
            {roles(role)}
          </Badge>
        </div>
        <div
          className="relative max-w-lg"
          role="search"
          aria-label={t("search")}
        >
          <label className="sr-only" htmlFor={searchId}>
            {t("search")}
          </label>
          <Search
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2"
          />
          <Input
            ref={searchField}
            id={searchId}
            type="search"
            className="min-h-11 ps-9 pe-11 [&::-webkit-search-cancel-button]:hidden"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t("search")}
          />
          {query && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("clearSearch")}
              onClick={clearSearch}
              className="absolute end-0 top-0 size-11"
            >
              <X aria-hidden />
            </Button>
          )}
        </div>
      </header>
      <p className="sr-only" role="status">
        {searching && t("results", { count: results.length })}
      </p>
      {searching ? (
        results.length ? (
          <section className="max-w-2xl pt-5">
            <SectionLabel>{t("searchResults")}</SectionLabel>
            <ul ref={resultList} className="divide-border divide-y border-b">
              {results.map(({ group, ...item }) => (
                <li key={`${item.href}:${item.title}`}>
                  <SettingsDirectoryLink
                    item={item}
                    group={group}
                    terms={terms}
                    exact={exactResults.length > 0}
                  />
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <EmptyState icon={<Search />} title={t("emptySearch")} />
        )
      ) : (
        <nav aria-label={t("title")} className="space-y-5 pt-4">
          <div className="grid gap-x-9 gap-y-5 @2xl:grid-cols-2">
            {columns.map((stack) => (
              <div key={stack[0]!.key} className="space-y-5">
                {stack.map(({ key, items }) => {
                  const Icon = groupIcons[key];
                  return (
                    <section key={key}>
                      <div className="border-border mb-1 flex items-center gap-2 border-b pb-2">
                        <Icon
                          aria-hidden
                          className="text-muted-foreground size-4 shrink-0"
                        />
                        <SectionLabel bordered={false}>
                          {t(`groups.${key}`)}
                        </SectionLabel>
                      </div>
                      <ul className="divide-border divide-y">
                        {items.map((item) => (
                          <li key={item.key}>
                            <SettingsDirectoryLink
                              item={{
                                ...item,
                                title: label(item.key),
                                description: t(`destinations.${item.key}`),
                              }}
                            />
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              </div>
            ))}
          </div>
          {danger && (
            <section className="border-border border-y py-2">
              <div className="text-destructive flex items-center gap-2 px-2 py-1">
                <AlertTriangle aria-hidden className="size-4 shrink-0" />
                <SectionLabel bordered={false} className="text-destructive">
                  {t("groups.danger")}
                </SectionLabel>
              </div>
              <ul className="grid gap-x-9 @2xl:grid-cols-2">
                {danger.items.map((item) => (
                  <li key={item.key}>
                    <SettingsDirectoryLink
                      item={{
                        ...item,
                        title:
                          item.key === "ownership"
                            ? t("ownership.title")
                            : label(item.key),
                        description: t(`destinations.${item.key}`),
                      }}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </nav>
      )}
    </div>
  );
}

function SettingsDirectoryLink({
  item,
  group,
  terms = [],
  exact = false,
}: {
  item: NavItem & { title: string; description: string; matched?: string };
  group?: string;
  terms?: string[];
  exact?: boolean;
}) {
  const t = useTranslations("redesign.adminSettings");
  const Arrow =
    item.key === "magazine" || item.key === "deleteMagazine"
      ? ArrowDownRight
      : ArrowRight;
  return (
    <Link
      href={item.href}
      scroll={!item.href.includes("?setting=")}
      className={cn(
        rowLink,
        "hover:bg-secondary/60 focus-visible:bg-secondary/60 group min-h-14 items-center gap-x-3 gap-y-1 px-2 py-2",
        group ? "grid grid-cols-[minmax(0,1fr)_auto] sm:flex" : "flex",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold">
          <span>{highlight(item.title, terms, exact)}</span>
          {item.ownerOnly && (
            <Badge variant="outline" className="font-normal">
              {t("ownerOnly")}
            </Badge>
          )}
        </span>
        <span className="text-muted-foreground block text-sm">
          {highlight(item.description, terms, exact)}
        </span>
        {item.matched && (
          <span className="block text-xs">
            {highlight(item.matched, terms, exact)}
          </span>
        )}
      </span>
      {group && (
        <Badge
          variant="secondary"
          className="col-start-1 row-start-2 w-fit justify-self-start font-normal whitespace-normal sm:max-w-[45%] sm:shrink-0 sm:text-end"
        >
          <span>{highlight(group, terms, exact)}</span>
        </Badge>
      )}
      <Arrow
        aria-hidden
        className={cn(
          "text-muted-foreground group-hover:text-foreground size-4 shrink-0",
          group && "col-start-2 row-start-1",
          Arrow === ArrowRight ? "rtl:rotate-180" : "rtl:-scale-x-100",
        )}
      />
    </Link>
  );
}
