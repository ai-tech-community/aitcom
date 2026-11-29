"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  MessageSquare,
  Search,
  Plus,
} from "lucide-react";
import { api } from "@/trpc/react";
import { authClient } from "@/server/better-auth/client";
import {
  useInitialAuthUser,
  usePageDocumentAuthUser,
} from "@/components/auth/session-provider";
import { documentAuthUser } from "@/server/better-auth/hub-session";
import { useRulesModal } from "@/components/community/rules-provider";
import { useRequireAuth } from "@/components/auth/auth-required-dialog";
import { Link } from "@/i18n/navigation";
import { roleCanModerateThreads } from "@/lib/communities/thread-moderation";
import { SectionLabel } from "@/components/ui/section-label";
import { Input } from "@/components/ui/input";
import { HubPageHeader } from "@/components/shells/hub-page-header";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSiteShell } from "@/components/site-chrome-gate";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { cn } from "@/lib/utils";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import { CategoryTabs, type Category } from "./category-tabs";
import { ThreadCard } from "./thread-card";
import { ThreadRow } from "./thread-row";

type Sort = "newest" | "mostReplied" | "trending" | "lastActive";

const DEBOUNCE_MS = 300;
const PAGE_SIZE = 20;

interface ForumPageProps {
  communitySlug?: string;
  memberRole?: "owner" | "admin" | "moderator" | "member" | null;
}

export function ForumPage(props: ForumPageProps = {}) {
  const params = useSearchParams();
  const shell = useSiteShell();
  const redesigned = shell === "community" || shell === "hub";
  const initialSearch = redesigned
    ? (params.get("q") ?? "").trim().slice(0, 200)
    : "";
  return (
    <ForumPageContent
      key={initialSearch}
      {...props}
      redesigned={redesigned}
      initialSearch={initialSearch}
    />
  );
}

function ForumPageContent({
  communitySlug,
  memberRole,
  redesigned,
  initialSearch,
}: ForumPageProps & { redesigned: boolean; initialSearch: string }) {
  const t = useTranslations("forum");
  const td = useTranslations("redesign.discussions");
  const { openRulesModal } = useRulesModal();
  const { data: session } = authClient.useSession();
  const user = documentAuthUser(
    useInitialAuthUser(),
    usePageDocumentAuthUser(),
    session?.user,
  );
  const { promptAuth } = useRequireAuth();

  const [category, setCategory] = useState<Category>("all");
  const [sort, setSort] = useState<Sort>("newest");
  const [search, setSearch] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [page, setPage] = useState(1);
  const searchRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Debounce search input
  const handleSearchChange = useCallback(
    (value: string) => {
      setSearch(value);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (redesigned && !value) {
        setDebouncedSearch("");
        setPage(1);
        return;
      }
      debounceRef.current = setTimeout(() => {
        setDebouncedSearch(value);
        setPage(1);
      }, DEBOUNCE_MS);
    },
    [redesigned],
  );

  // Cleanup debounce on unmount
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // Reset page when category or sort changes
  const handleCategoryChange = useCallback((cat: Category) => {
    setCategory(cat);
    setPage(1);
  }, []);

  const handleSortChange = useCallback((s: Sort) => {
    setSort(s);
    setPage(1);
  }, []);

  const { data, isLoading, isError, error, refetch } =
    api.forum.getThreads.useQuery(
      {
        category,
        sort,
        search: debouncedSearch || undefined,
        limit: PAGE_SIZE,
        page,
        communitySlug,
      },
      {
        // NOT_FOUND is a final answer (unlisted community, viewer not a member).
        retry: (failureCount, err) =>
          err.data?.code !== "NOT_FOUND" && failureCount < 3,
      },
    );
  const membersOnly = !!communitySlug && error?.data?.code === "NOT_FOUND";

  const threads = data?.threads ?? [];
  const hasNextPage = data?.hasNextPage ?? false;
  const noResults = !isLoading && threads.length === 0 && debouncedSearch;
  const newThreadHref = communitySlug
    ? (`/forum/new?community=${communitySlug}` as never)
    : "/forum/new";
  const noThreads = !isLoading && threads.length === 0 && !debouncedSearch;

  const isCommunity = !!communitySlug;
  const sortOptions = [
    { value: "newest", label: t("sortNewest") },
    { value: "mostReplied", label: t("sortMostReplied") },
    { value: "trending", label: t("sortTrending") },
    { value: "lastActive", label: t("sortLastActive") },
  ] as const;

  if (redesigned) {
    const pinned = threads.filter((thread) => thread.isPinned);
    const ordinary = threads.filter((thread) => !thread.isPinned);
    const canModerate = roleCanModerateThreads(memberRole);
    const renderThread = (thread: (typeof threads)[number]) => (
      <ThreadRow
        key={thread.id}
        thread={thread}
        communitySlug={communitySlug}
        canModerate={canModerate}
      />
    );
    const startDiscussion = user ? (
      <Button asChild className="min-h-11 motion-reduce:transition-none">
        <Link href={newThreadHref} data-forum-submit="">
          <Plus aria-hidden="true" />
          {td("newThread")}
        </Link>
      </Button>
    ) : (
      <Button
        type="button"
        variant="outline"
        className="min-h-11 shadow-none motion-reduce:transition-none"
        onClick={() => promptAuth(t("loginToPost"))}
      >
        {t("loginToPost")}
      </Button>
    );
    const actions = (
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 motion-reduce:transition-none"
          onClick={() => openRulesModal(communitySlug)}
        >
          <BookOpen aria-hidden="true" />
          {td("rules")}
        </Button>
        {startDiscussion}
      </div>
    );
    const count =
      !isLoading && data && !isError
        ? td("threadCount", { count: data.totalDocs })
        : null;

    return (
      <div
        data-discussion-index=""
        className={
          communitySlug
            ? cn(
                "mx-auto min-w-0 pb-8",
                isOpenCommunitiesEnabled() ? "max-w-community" : "max-w-4xl",
              )
            : "min-w-0"
        }
      >
        {communitySlug ? (
          <header className="border-border flex flex-wrap items-end justify-between gap-x-5 gap-y-4 border-b pb-5 sm:pb-6">
            <div>
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1 className="font-community-heading text-foreground text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
                  {t("title")}
                </h1>
                {count && (
                  <span className="text-muted-foreground text-sm">{count}</span>
                )}
              </div>
              <p className="text-muted-foreground mt-1.5 max-w-prose text-sm leading-relaxed">
                {td("description")}
              </p>
            </div>
            {actions}
          </header>
        ) : (
          <HubPageHeader
            title={t("title")}
            description={
              <>
                <p>{td("description")}</p>
                {count ? <p className="text-sm">{count}</p> : null}
              </>
            }
            actions={actions}
            className="mb-0"
          />
        )}

        <div className="border-border grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b py-2 sm:gap-x-3">
          <div className="relative min-w-0">
            <Search
              aria-hidden="true"
              className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2"
            />
            <Input
              type="search"
              ref={searchRef}
              aria-label={td("search")}
              placeholder={td("search")}
              maxLength={200}
              value={search}
              onChange={(event) => handleSearchChange(event.target.value)}
              className="h-11 ps-9 shadow-none"
            />
          </div>
          <Select
            value={sort}
            onValueChange={(value) => handleSortChange(value as Sort)}
          >
            <SelectTrigger
              aria-label={t("sort")}
              className="min-h-11 max-w-36 shadow-none sm:max-w-none"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent
              position="popper"
              className="motion-reduce:animate-none"
            >
              {sortOptions.map((item) => (
                <SelectItem
                  key={item.value}
                  value={item.value}
                  className="min-h-11 sm:min-h-8"
                >
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <div className="col-span-2 min-w-0">
            <CategoryTabs
              active={category}
              onChange={handleCategoryChange}
              redesigned
            />
          </div>
        </div>

        <section aria-label={td("threads")} aria-busy={isLoading}>
          <SectionLabel
            id="forum-threads-heading"
            bordered={false}
            className="px-1 pt-5 pb-1 sm:px-2"
          >
            {td(pinned.length ? "pinnedGroup" : "threads")}
          </SectionLabel>
          {isLoading ? (
            <div aria-hidden="true" className="divide-border divide-y">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex gap-3 px-2 py-4">
                  <Skeleton className="size-8 shrink-0 rounded-full" />
                  <div className="w-3/5 space-y-2">
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="h-4 w-16" />
                  </div>
                </div>
              ))}
            </div>
          ) : membersOnly ? (
            <div className="py-8">
              <h3 className="font-semibold">{t("membersOnlyTitle")}</h3>
              <p className="text-muted-foreground mt-1 text-sm">
                {t("membersOnlyDescription")}
              </p>
              <Button
                asChild
                variant="outline"
                className="mt-4 min-h-11 shadow-none"
              >
                <Link href={`/communities/${communitySlug}` as never}>
                  {td("backToCommunity")}
                </Link>
              </Button>
            </div>
          ) : isError ? (
            <ErrorState
              onRetry={() => void refetch()}
              className="[&_button]:min-h-11"
            />
          ) : threads.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <span className="bg-muted text-foreground grid size-11 place-items-center rounded-md">
                <MessageSquare className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="text-base font-semibold">
                  {debouncedSearch || category !== "all"
                    ? td("noMatches")
                    : td("emptyTitle")}
                </h3>
                <p className="text-muted-foreground mt-1 text-sm">
                  {debouncedSearch || category !== "all"
                    ? td("tryAnotherSearch")
                    : td("emptyDescription")}
                </p>
              </div>
              {(debouncedSearch || category !== "all") && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 shadow-none"
                  onClick={() => {
                    handleSearchChange("");
                    handleCategoryChange("all");
                    searchRef.current?.focus();
                  }}
                >
                  {td("clearFilters")}
                </Button>
              )}
            </div>
          ) : (
            <>
              {pinned.length > 0 && (
                <ul aria-labelledby="forum-threads-heading">
                  {pinned.map(renderThread)}
                </ul>
              )}
              {ordinary.length > 0 && (
                <>
                  {pinned.length > 0 && (
                    <SectionLabel
                      id="forum-ordinary-threads-heading"
                      bordered={false}
                      className="border-border mt-1 border-t px-1 pt-5 pb-1 sm:px-2"
                    >
                      {td("threads")}
                    </SectionLabel>
                  )}
                  <ul
                    aria-labelledby={
                      pinned.length
                        ? "forum-ordinary-threads-heading"
                        : "forum-threads-heading"
                    }
                  >
                    {ordinary.map(renderThread)}
                  </ul>
                </>
              )}
            </>
          )}
        </section>
        {(page > 1 || hasNextPage) && (
          <nav
            aria-label={td("threadPages")}
            className="border-border flex flex-wrap items-center justify-between gap-2 border-t pt-3"
          >
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              disabled={page === 1 || isLoading}
              onClick={() => setPage(page - 1)}
            >
              <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
              {td("previousPage")}
            </Button>
            <span
              className="text-muted-foreground font-mono text-xs"
              aria-live="polite"
            >
              {td("pageNumber", { page })}
            </span>
            <Button
              type="button"
              variant="ghost"
              className="min-h-11"
              disabled={!hasNextPage || isLoading}
              onClick={() => setPage(page + 1)}
            >
              {td("nextPage")}
              <ArrowRight aria-hidden="true" className="rtl:rotate-180" />
            </Button>
          </nav>
        )}
      </div>
    );
  }

  return (
    <div className={isCommunity ? "" : "mx-auto max-w-6xl px-6 py-12 sm:px-12"}>
      {/* Header — only on the global forum page */}
      {!isCommunity && (
        <div className="mb-8">
          <h1 className="text-foreground text-2xl font-semibold tracking-tight">
            {t("title")}
          </h1>
          <p className="text-muted-foreground mt-1 font-mono text-xs tracking-wider">
            {t("subtitle")}
          </p>
        </div>
      )}

      {/* Search + New Thread */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search className="text-muted-foreground absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder={t("search")}
            className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-ring/30 w-full rounded-md border py-2 pr-3 pl-9 font-mono text-xs focus:ring-1 focus:outline-none"
          />
        </div>
        {user ? (
          <Link
            href={newThreadHref}
            className="bg-primary text-primary-foreground hover:bg-primary/90 flex shrink-0 items-center gap-1.5 rounded-md px-4 py-2 font-mono text-xs font-semibold tracking-widest uppercase transition-colors"
          >
            <Plus className="h-3 w-3" />
            {t("newThread")}
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => promptAuth("Sign in to post a thread")}
            className="text-muted-foreground hover:text-foreground shrink-0 font-mono text-xs underline underline-offset-4 transition-colors"
          >
            {t("loginToPost")}
          </button>
        )}
      </div>

      {/* Category tabs + Sort */}
      <div
        data-forum-filters=""
        className="border-border mb-5 flex items-center justify-between gap-4 border-b pb-3"
      >
        <CategoryTabs active={category} onChange={handleCategoryChange} />
        <div className="flex shrink-0 items-center gap-2">
          <span className="text-muted-foreground font-mono text-xs tracking-widest uppercase">
            {t("sort")}:
          </span>
          <select
            value={sort}
            onChange={(e) => handleSortChange(e.target.value as Sort)}
            className="border-border bg-background text-foreground focus:border-ring focus:ring-ring/30 w-full rounded border px-2 py-1 font-mono text-xs focus:ring-1 focus:outline-none sm:w-auto"
          >
            {sortOptions.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Thread list */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-16 rounded-lg" />
          ))}
        </div>
      ) : membersOnly ? (
        <div className="bg-primary/5 border-primary/20 rounded-md border p-4">
          <h2 className="font-medium">{t("membersOnlyTitle")}</h2>
          <p className="text-muted-foreground text-sm">
            {t("membersOnlyDescription")}
          </p>
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : noResults ? (
        <p className="text-muted-foreground py-12 text-center font-mono text-xs">
          {t("noResults")}
        </p>
      ) : noThreads ? (
        <p className="text-muted-foreground py-12 text-center font-mono text-xs">
          {t("noThreads")}
        </p>
      ) : (
        <div className="space-y-3">
          {threads.map((thread, i) => (
            <ThreadCard
              key={thread.id}
              thread={thread}
              index={i}
              memberRole={memberRole}
              communitySlug={communitySlug}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {hasNextPage && !isLoading && (
        <div className="mt-6 text-center">
          <button
            onClick={() => setPage((p) => p + 1)}
            className="border-border text-muted-foreground hover:border-ring hover:bg-secondary rounded-md border px-6 py-2 font-mono text-xs font-semibold tracking-widest uppercase transition-colors"
          >
            {t("loadMore")}
          </button>
        </div>
      )}
    </div>
  );
}
