"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { defaultFilter } from "cmdk";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CalendarDays,
  Compass,
  FileText,
  LockKeyhole,
  Search,
  SearchX,
  MessageSquareText,
  UsersRound,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
} from "@/components/ui/command";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { SectionLabel } from "@/components/ui/section-label";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Skeleton } from "@/components/ui/skeleton";
import { usePathname, useRouter } from "@/i18n/navigation";
import {
  SEARCH_MAX_LENGTH,
  SEARCH_MIN_LENGTH,
  SEARCH_PREVIEW_LIMIT,
} from "@/lib/communities/header-search";
import { cn } from "@/lib/utils";
import { useHubNavigation } from "./hub-navigation";
import type { ShellNavGroup } from "./navigation";
import { SearchMatch, SearchResultOption } from "./search-result-option";
import { rankResults, resultAuthor, type ResultTab } from "./search-results";
import {
  initialResultsView,
  SearchResultsControls,
  type ResultCount,
  type ResultsView,
} from "./search-results-controls";
import { SearchResultsList } from "./search-results-list";
import { shellIconButton } from "./shell-navigation";
import { usePageFinderResults } from "./use-page-finder-results";

type SearchScope = "community" | "all";
type SearchDraft = { query: string; scope: SearchScope };
const historyKey = "aitPageFinder";

function keepButtonKeys(event: KeyboardEvent) {
  if (event.target instanceof HTMLButtonElement && event.key !== "Escape")
    event.stopPropagation();
}

function SearchState({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div
      className="mx-auto flex min-h-44 max-w-sm flex-col items-center justify-center gap-2 px-4 py-8 text-center"
      onKeyDown={keepButtonKeys}
    >
      <span
        className="border-border text-muted-foreground flex size-10 items-center justify-center rounded-lg border"
        aria-hidden
      >
        {icon}
      </span>
      <div role="status" className="space-y-2">
        <p className="font-semibold">{title}</p>
        <p className="text-muted-foreground text-sm">{description}</p>
      </div>
      {children}
    </div>
  );
}

export function PageFinder({
  groups,
  communitySlug,
  communityName,
  communityNames,
  signedIn,
  iconOnly = false,
}: {
  groups: readonly ShellNavGroup[];
  communitySlug?: string;
  communityName: string;
  communityNames?: ReadonlyMap<string, string>;
  signedIn: boolean;
  iconOnly?: boolean;
}) {
  const t = useTranslations("redesign.notificationsSearch.search");
  const shell = useTranslations("redesign.shell");
  const common = useTranslations("common");
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [view, setView] = useState(initialResultsView);
  const [selected, setSelected] = useState("");
  const searchVersion = useRef(0);
  const locale = useLocale();
  const [draft, setDraft] = useState<SearchDraft>({
    query: "",
    scope: communitySlug ? "community" : "all",
  });
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const pointerReturn = useRef(false);
  const scopeDescription = useId();
  const scope = communitySlug ? draft.scope : "all";
  const query = draft.query.trim();
  const searchable = query.length >= SEARCH_MIN_LENGTH;
  const groupsWithResults = usePageFinderResults(
    open ? query : "",
    scope === "community" ? communitySlug : undefined,
    open,
  );
  const communityRoot = communitySlug ? `/communities/${communitySlug}` : "";
  const communityPages = groups.flatMap(({ items }) => items);
  const localForum = `${communityRoot}/forum`;
  const scopeRoot = scope === "community" ? communityRoot : "";
  const membersHref = `${scopeRoot}/members`;
  const eventsHref = `${scopeRoot}/events`;
  const canOpen = (href: string) =>
    scope === "all" ||
    communityPages.some((item) => item.href === href && !item.locked);
  const forumHref =
    scope === "community" &&
    communityPages.some(({ href }) => href === localForum)
      ? localForum
      : "/forum";
  const searchParams = new URLSearchParams({ q: query });
  const destinations = [
    ...(searchable
      ? [
          {
            href: `${forumHref}?${searchParams}`,
            label: t("searchForum", { query }),
            icon: MessageSquareText,
          },
          ...(canOpen(membersHref)
            ? [
                {
                  href: `${membersHref}?${searchParams}`,
                  label: t("filterMembers", { query }),
                  icon: UsersRound,
                },
              ]
            : []),
          {
            href: `/communities?${searchParams}#all-communities-title`,
            label: t("filterCommunities", { query }),
            icon: Compass,
          },
        ]
      : []),
    ...(canOpen(eventsHref)
      ? [{ href: eventsHref, label: t("seeEvents"), icon: CalendarDays }]
      : []),
  ];
  const hub = useHubNavigation(signedIn);
  const navigation: readonly ShellNavGroup[] =
    scope === "all" && communitySlug
      ? [
          ...groups.filter(({ label }) => label !== shell("account")),
          { label: shell("hubPages"), items: hub.pages },
          {
            label: shell("account"),
            items: [
              ...hub.account,
              ...groups
                .filter(({ label }) => label === shell("account"))
                .flatMap(({ items }) => items)
                .filter(
                  ({ href }) => !hub.account.some((item) => item.href === href),
                ),
            ],
          },
        ]
      : groups;
  const [mac, setMac] = useState(false);

  useEffect(() => {
    setMac(/Mac|iPhone|iPad|iPod/i.test(navigator.platform));
  }, []);

  useEffect(() => {
    function restore() {
      searchVersion.current++;
      setExpanded(false);
      setView(initialResultsView);
      setSelected("");
      const previous = window.history.state?.[historyKey] as
        | (SearchDraft & {
            pathname: string;
            url: string;
            expanded: boolean;
            view: ResultsView;
          })
        | undefined;
      if (
        previous?.pathname === pathname &&
        previous.url === window.location.href
      ) {
        setDraft({ query: previous.query, scope: previous.scope });
        setExpanded(previous.expanded ?? false);
        setView(previous.view ?? initialResultsView);
        setOpen(true);
        return;
      }
      setOpen(false);
      setDraft({ query: "", scope: communitySlug ? "community" : "all" });
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [pathname, communitySlug]);

  useEffect(() => {
    function onKey(event: globalThis.KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== "k")
        return;
      if (
        event.defaultPrevented ||
        (event.target instanceof HTMLElement &&
          event.target.closest("input, select, textarea, [contenteditable]")) ||
        document.querySelector('[role="dialog"][data-state="open"]')
      )
        return;
      event.preventDefault();
      setOpen(true);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function changeOpen(next: boolean) {
    if (!next) {
      resetResults();
      setExpanded(false);
    }
    if (!next && window.history.state?.[historyKey]) {
      window.history.replaceState(
        { ...window.history.state, [historyKey]: null },
        "",
      );
    }
    if (next) setView(initialResultsView);
    setOpen(next);
  }

  function select(href: string) {
    window.history.replaceState(
      {
        ...window.history.state,
        [historyKey]: {
          ...draft,
          scope,
          pathname,
          url: window.location.href,
          expanded,
          view,
        },
      },
      "",
    );
    setOpen(false);
    router.push(href);
  }

  function resetResults() {
    searchVersion.current++;
    setView(initialResultsView);
    setSelected("");
  }

  function changeScope(next: SearchScope) {
    resetResults();
    setDraft((previous) => ({ ...previous, scope: next }));
  }

  function changeQuery(value: string) {
    resetResults();
    setDraft((previous) => ({ ...previous, query: value }));
  }

  const pageGroups = navigation.map(({ label, items }) => ({
    label,
    items: items
      .map((item) => ({
        item,
        score: query ? defaultFilter(item.href, query, [item.label]) : 1,
      }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ item }) => item),
  }));
  const pageCount = pageGroups.reduce(
    (total, { items }) => total + items.length,
    0,
  );
  const counts: Record<ResultTab, ResultCount> = {
    all: {
      count:
        pageCount +
        groupsWithResults.reduce(
          (count, group) => count + group.items.length,
          0,
        ),
      more: groupsWithResults.some((group) => group.more),
    },
    threads: { count: 0 },
    members: { count: 0 },
    courses: { count: 0 },
    pages: { count: pageCount },
  };
  for (const { kind, items, more } of groupsWithResults) {
    counts[kind] = { count: items.length, more };
  }
  const shownKind = (kind: ResultTab) =>
    !expanded || view.tab === "all" || view.tab === kind;
  const authors =
    expanded && shownKind("threads")
      ? [
          ...new Set(
            (
              groupsWithResults.find(({ kind }) => kind === "threads")?.items ??
              []
            )
              .map(resultAuthor)
              .filter((name): name is string => !!name),
          ),
        ].sort((a, b) => a.localeCompare(b, locale))
      : [];
  const shownGroups = groupsWithResults
    .filter(({ kind }) => shownKind(kind))
    .map((group) => ({
      ...group,
      items: view.author
        ? group.items.filter((item) => resultAuthor(item) === view.author)
        : group.items,
      more: group.more && (!view.author || group.kind === "threads"),
    }))
    .filter(
      ({ items, more, failed, loading }) =>
        items.length || more || failed || loading,
    );
  const shownPages = shownKind("pages") && !view.author ? pageGroups : [];
  const count =
    shownPages.reduce((total, { items }) => total + items.length, 0) +
    shownGroups.reduce((total, { items }) => total + items.length, 0);
  const hasMore = shownGroups.some((group) => group.more);
  const loading = shownGroups.some(
    (group) => group.loading || group.fetchingMore,
  );
  const failed = shownGroups.some((group) => group.failed);

  function changeView(next: ResultsView) {
    setView(next);
    setSelected("");
  }

  function showFullResults() {
    changeView(initialResultsView);
    setExpanded(true);
    input.current?.focus();
  }

  function showPreview() {
    changeView(initialResultsView);
    setExpanded(false);
    input.current?.focus();
  }

  function renderGroup(
    label: string,
    count: number,
    more: boolean,
    children: ReactNode,
  ) {
    return (
      <CommandGroup
        key={label}
        heading={
          <SectionLabel as="span" bordered={false}>
            {t("groupCount", {
              kind: label,
              count: more ? `${count}+` : count,
            })}
          </SectionLabel>
        }
        className="min-w-0"
      >
        {children}
      </CommandGroup>
    );
  }

  const groupOptions = shownGroups.map((group) => {
    const { kind, items, more, loading, failed, fetchingMore } = group;
    const ranked = rankResults(items, query, view.sort, locale);
    const visible = expanded ? ranked : ranked.slice(0, SEARCH_PREVIEW_LIMIT);
    return renderGroup(
      t(kind),
      items.length,
      more ?? false,
      <>
        {visible.map((item) => (
          <SearchResultOption
            key={item.id}
            kind={kind}
            item={item}
            query={query}
            communityName={
              scope === "all" && item.communityId
                ? communityNames?.get(item.communityId)
                : undefined
            }
            onSelect={select}
          />
        ))}
        {(loading || fetchingMore) && (
          <div
            role="status"
            className="flex min-h-11 items-center gap-2.5 px-2.5"
          >
            <Skeleton
              className="size-7 motion-reduce:animate-none"
              aria-hidden
            />
            <Skeleton
              className="h-3 w-1/2 motion-reduce:animate-none"
              aria-hidden
            />
            <span className="sr-only">
              {t("loadingKind", { kind: t(kind) })}
            </span>
          </div>
        )}
        {!loading &&
          !fetchingMore &&
          (failed || (more && (expanded || items.length === 0))) && (
            <CommandItem
              value={`more:${kind}`}
              forceMount
              onSelect={() => {
                if (failed) {
                  void group.retry();
                  return;
                }
                const version = searchVersion.current;
                void group.loadMore?.().then((result) => {
                  if (version !== searchVersion.current || !result.isSuccess)
                    return;
                  const previous = new Set(items.map(({ id }) => id));
                  const next = result.data?.pages
                    .at(-1)
                    ?.items.find(
                      (item) =>
                        !previous.has(item.id) &&
                        (!view.author || resultAuthor(item) === view.author),
                    );
                  if (next) {
                    setSelected((current) =>
                      current === `more:${kind}`
                        ? `${kind}:${next.href}`
                        : current,
                    );
                  }
                });
              }}
              className="text-muted-foreground data-[selected=true]:bg-secondary min-h-11 cursor-pointer px-2.5 text-xs font-medium"
            >
              {failed
                ? t("retryKind", { kind: t(kind) })
                : t("moreKind", { kind: t(kind) })}
            </CommandItem>
          )}
      </>,
    );
  });

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          ref={trigger}
          onBlur={(event) =>
            event.currentTarget.removeAttribute("data-pointer-return")
          }
          onKeyDown={(event) =>
            event.currentTarget.removeAttribute("data-pointer-return")
          }
          aria-label={t("title")}
          aria-keyshortcuts={mac ? "Meta+K" : "Control+K"}
          title={t("title")}
          className={cn(
            shellIconButton,
            "text-muted-foreground hover:text-foreground data-[pointer-return]:focus-visible:ring-0",
            !iconOnly && "lg:w-auto lg:gap-2 lg:px-2.5",
          )}
        >
          <Search className="size-4 shrink-0" aria-hidden />
          {!iconOnly && (
            <>
              <span className="hidden text-sm font-medium xl:inline">
                {t("title")}
              </span>
              <kbd className="border-border text-muted-foreground hidden rounded border px-1.5 py-0.5 text-xs xl:inline">
                {t(mac ? "shortcutMac" : "shortcut")}
              </kbd>
            </>
          )}
        </button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        onPointerDownCapture={() => {
          pointerReturn.current = true;
        }}
        onPointerDownOutside={() => {
          pointerReturn.current = true;
        }}
        onKeyDownCapture={() => {
          pointerReturn.current = false;
        }}
        onEscapeKeyDown={() => {
          pointerReturn.current = false;
        }}
        onCloseAutoFocus={() => {
          if (pointerReturn.current)
            trigger.current?.setAttribute("data-pointer-return", "");
          pointerReturn.current = false;
        }}
        overlayClassName="motion-reduce:animate-none"
        className={cn(
          "border-border top-[max(0.75rem,env(safe-area-inset-top))] flex h-[min(39rem,calc(100dvh-1.5rem))] max-w-[calc(100%-1.5rem)] translate-y-0 flex-col gap-0 overflow-hidden p-0 motion-reduce:animate-none sm:top-[6dvh] sm:h-[min(39rem,88dvh)] sm:max-w-2xl",
          expanded && "h-[calc(100dvh-1.5rem)] sm:h-[88dvh] sm:max-w-3xl",
        )}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          input.current?.focus();
        }}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-1">
            {expanded && (
              <Button
                variant="ghost"
                className={cn(shellIconButton, "-ms-2")}
                aria-label={t("backToPreview")}
                onClick={showPreview}
              >
                <ArrowLeft className="size-4" aria-hidden />
              </Button>
            )}
            <DialogTitle className="text-lg tracking-tight">
              {t(expanded ? "resultsLabel" : "title")}
            </DialogTitle>
          </div>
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
        <DialogDescription className="sr-only">
          {t("description")}
        </DialogDescription>
        <Command
          shouldFilter={false}
          value={selected}
          onValueChange={setSelected}
          className="bg-background text-foreground min-h-0 flex-1 rounded-none"
          label={t("inputLabel")}
        >
          <div className="shrink-0 px-4 sm:px-5">
            <div className="border-input focus-within:border-foreground focus-within:ring-foreground rounded-md border focus-within:ring-1 [&_[data-slot=command-input-wrapper]]:h-11 [&_[data-slot=command-input-wrapper]]:border-0">
              <CommandInput
                ref={input}
                aria-label={t("inputLabel")}
                maxLength={SEARCH_MAX_LENGTH}
                value={draft.query}
                onValueChange={changeQuery}
                placeholder={t("placeholder")}
                className="h-11 text-base sm:text-sm"
              />
            </div>
            <div
              className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 sm:flex-nowrap"
              onKeyDown={(event) => {
                if (event.key !== "Escape") event.stopPropagation();
              }}
            >
              {communitySlug && (
                <SegmentedControl<SearchScope>
                  aria-label={t("scope")}
                  aria-describedby={
                    scope === "community" ? scopeDescription : undefined
                  }
                  value={scope}
                  options={[
                    { value: "community", label: t("community") },
                    {
                      value: "all",
                      label: t(signedIn ? "allCommunities" : "publicSearch"),
                    },
                  ]}
                  onValueChange={changeScope}
                  className="h-12 max-w-full text-xs sm:h-9 sm:text-sm [&_[data-slot=segmented-control-item]]:whitespace-normal [&_[data-slot=segmented-control-item]]:shadow-none [&_[data-slot=segmented-control-item]]:motion-reduce:transition-none [&_[data-state=active]]:font-semibold"
                />
              )}
              <span
                id={scopeDescription}
                className={cn(
                  "text-muted-foreground min-w-0 truncate text-xs",
                  communitySlug && scope !== "community" && "invisible",
                )}
                dir="auto"
              >
                {communitySlug
                  ? communityName
                  : t(signedIn ? "allCommunities" : "publicSearch")}
              </span>
            </div>
          </div>
          <SearchResultsControls
            expanded={expanded}
            counts={counts}
            kinds={groupsWithResults.map(({ kind }) => kind)}
            authors={authors}
            view={view}
            onChange={changeView}
          >
            <SearchResultsList
              key={JSON.stringify([query, scope, expanded, view])}
              label={t("resultsLabel")}
              loading={loading}
              status={
                <>
                  {!loading && !failed && !hasMore && count === 0 && (
                    <SearchState
                      icon={<SearchX className="size-4" />}
                      title={t("emptyTitle")}
                      description={
                        expanded && (view.author || view.tab !== "all")
                          ? t("emptyFiltered")
                          : searchable
                            ? t("emptyBody", { query })
                            : t("minQuery")
                      }
                    >
                      {searchable && (
                        <div className="mt-2 flex flex-wrap justify-center gap-2">
                          {expanded && (view.author || view.tab !== "all") && (
                            <Button
                              variant="outline"
                              className="min-h-11 shadow-none"
                              onClick={() => {
                                changeView(initialResultsView);
                                input.current?.focus();
                              }}
                            >
                              {t("resetFilters")}
                            </Button>
                          )}
                          {scope === "community" && !expanded && (
                            <Button
                              variant="outline"
                              className="min-h-11 shadow-none"
                              onClick={() => {
                                changeScope("all");
                                input.current?.focus();
                              }}
                            >
                              {t(
                                signedIn
                                  ? "searchAllCommunities"
                                  : "searchPublic",
                              )}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            className="min-h-11"
                            onClick={() => {
                              changeQuery("");
                              input.current?.focus();
                            }}
                          >
                            {t("clear")}
                          </Button>
                        </div>
                      )}
                    </SearchState>
                  )}
                </>
              }
            >
              {groupOptions}
              {shownPages.map(
                ({ label, items }) =>
                  items.length > 0 &&
                  renderGroup(
                    label,
                    items.length,
                    false,
                    items.map((item) => {
                      const Icon = item.locked
                        ? LockKeyhole
                        : (item.icon ?? FileText);
                      return (
                        <CommandItem
                          key={item.href}
                          value={`pages:${item.href}`}
                          onSelect={() => select(item.href)}
                          className="data-[selected=true]:bg-secondary min-h-11 cursor-pointer px-2.5"
                        >
                          <Icon aria-hidden />
                          <span dir="auto">
                            <SearchMatch text={item.label} query={query} />
                          </span>
                          {item.locked && (
                            <span className="sr-only">{` ${t("lockedPage")}`}</span>
                          )}
                        </CommandItem>
                      );
                    }),
                  ),
              )}
              {shownKind("pages") && !view.author && (
                <CommandGroup
                  heading={
                    <SectionLabel as="span" bordered={false}>
                      {t("searchDestinations")}
                    </SectionLabel>
                  }
                  className="min-w-0"
                >
                  {destinations.map(({ href, label, icon: Icon }) => (
                    <CommandItem
                      key={href}
                      value={`destination:${href}`}
                      onSelect={() => select(href)}
                      className="data-[selected=true]:bg-secondary min-h-11 cursor-pointer px-2.5"
                    >
                      <Icon aria-hidden />
                      <span dir="auto">{label}</span>
                      <ArrowRight className="ms-auto" aria-hidden />
                    </CommandItem>
                  ))}
                </CommandGroup>
              )}
            </SearchResultsList>
          </SearchResultsControls>
          <div
            className="border-border text-muted-foreground flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t px-4 text-xs sm:px-5"
            onKeyDown={keepButtonKeys}
          >
            {!expanded && searchable && (count > 0 || hasMore) ? (
              <Button
                variant="ghost"
                size="sm"
                className="text-foreground -ms-2.5 min-h-11 px-2.5 font-semibold"
                onClick={showFullResults}
              >
                {hasMore
                  ? t("showAvailable", { count })
                  : t("showAll", { count })}
                <ArrowRight className="size-4" aria-hidden />
              </Button>
            ) : (
              <span aria-live="polite">
                {loading
                  ? common("loading")
                  : failed
                    ? t("partialResults", { count })
                    : hasMore && !view.author
                      ? t("atLeastResults", { count })
                      : t("resultCount", { count })}
              </span>
            )}
            <ul className="hidden flex-wrap items-center gap-3 sm:flex">
              <li className="flex items-center gap-1">
                <kbd className="bg-secondary flex gap-0.5 rounded p-1">
                  <ArrowUp className="size-3" aria-label={t("up")} />
                  <ArrowDown className="size-3" aria-label={t("down")} />
                </kbd>
                {shell("keysNavigate")}
              </li>
              <li>
                <kbd className="bg-secondary me-1 rounded px-1.5 py-0.5">
                  {shell("keyEnter")}
                </kbd>
                {shell("keysOpen")}
              </li>
              <li>
                <kbd className="bg-secondary me-1 rounded px-1.5 py-0.5">
                  {shell("keyEscape")}
                </kbd>
                {shell("keysClose")}
              </li>
            </ul>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  );
}
