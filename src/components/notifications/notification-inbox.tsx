"use client";

import {
  Fragment,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowRight,
  Award,
  CalendarDays,
  Bell,
  BellOff,
  Mail,
  Check,
  CheckCheck,
  ChevronDown,
  Ellipsis,
  Flag,
  Settings2,
  Trash2,
  UserPlus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { useConfirm } from "@/components/confirm-dialog";
import {
  SectionBody,
  statusFromQueries,
} from "@/components/dashboard/dashboard-section";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadMore } from "@/components/ui/load-more";
import { RelativeTime } from "@/components/ui/relative-time";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import {
  NOTIFICATION_VIEWS,
  POST_MENTION_NOTIFICATION,
  notificationNoticeHref,
  type NotificationView,
} from "@/lib/notification-view";
import { NOTIFICATION_SETTINGS_HREF } from "@/lib/dashboard-routes";
import { cn } from "@/lib/utils";
import { api } from "@/trpc/react";
import {
  groupNotices,
  noticeKind,
  noticePreview,
  type Notice,
} from "./notification-groups";
import {
  notificationRows,
  useWholeNotificationRows,
} from "./use-whole-notification-rows";
import { NOTIFICATIONS_PAGE_SIZE } from "./notifications-query";
import { useNotificationActions } from "./use-notification-actions";

const noticeIcons = new Map([
  ["badge_earned", Award],
  ["event_agenda_cancelled", CalendarDays],
  ["event_reminder", CalendarDays],
  ["event_conflict", CalendarDays],
  ["hackathon_staff_grant", CalendarDays],
  ["community_invite", UserPlus],
  ["introduction_request", UserPlus],
  ["post_reported", Flag],
]);

function noticeDestination(notice: Notice) {
  const metadata = notice.metadata;
  const kind = noticeKind(notice);
  const configuredPath =
    metadata?.reviewPath ??
    (notice.type === "post_reported" ? metadata?.path : null);
  const slug =
    kind === "event" || kind === "challenge"
      ? metadata?.eventSlug
      : kind === "project"
        ? metadata?.projectSlug
        : undefined;
  const path =
    typeof configuredPath === "string" && /^\/(?![\\/])/.test(configuredPath)
      ? configuredPath
      : typeof slug === "string" && /^[A-Za-z0-9_-]+$/.test(slug)
        ? `/${kind === "project" ? "launchpad" : "events"}/${slug}`
        : null;
  const label = metadata?.linkLabel;
  const destinationKind =
    path && /^(?:\/communities\/[^/]+)?\/events\//.test(path)
      ? kind === "challenge"
        ? "openChallenge"
        : "openEvent"
      : path?.startsWith("/launchpad/")
        ? "openProject"
        : undefined;
  return {
    href: path ?? notificationNoticeHref(notice.id),
    stored: path !== null,
    label: typeof label === "string" ? label.trim() : "",
    destinationKind,
  } as const;
}

const AUTOMATIC_SCAN_PAGES = 5;

function InboxRow({
  notice,
  compact,
  onToggle,
  onOpen,
  onDelete,
  detailRow = false,
  focused = false,
  summary,
  pending,
}: {
  notice: Notice;
  compact: boolean;
  onToggle: () => void;
  onOpen: () => void;
  onDelete?: (row: HTMLLIElement) => void;
  detailRow?: boolean;
  focused?: boolean;
  summary?: {
    label: string;
    subject?: string;
    updates: number;
    unread: boolean;
    expanded: boolean;
    controls: string;
    toggle: () => void;
  };
  pending: boolean;
}) {
  const t = useTranslations("dashboard.notifications");
  const copy = useTranslations("redesign.notificationsSearch.inbox");
  const titleId = useId();
  const rowRef = useRef<HTMLLIElement>(null);
  const unread = summary?.unread ?? !notice.readAt;
  const destination = noticeDestination(notice);
  const label =
    destination.label ||
    (destination.destinationKind
      ? copy(destination.destinationKind)
      : destination.stored
        ? notice.type === "post_reported"
          ? copy("reviewPost")
          : t("reviewSuggestion")
        : copy("fallback"));
  const Icon = noticeIcons.get(notice.type) ?? Bell;
  const stateLabel = unread ? t("markRead") : t("markUnread");
  const preview = compact ? noticePreview(notice.content) : "";

  return (
    <li
      data-slot="notification-row"
      ref={rowRef}
      data-notice-id={notice.id}
      data-unread={unread || undefined}
      className={cn(
        "group border-border grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2.5 border-b last:border-0",
        compact
          ? "min-h-16 px-3 py-1.5 sm:px-4 sm:py-2"
          : "px-2 py-3 sm:gap-4 sm:px-3",
        summary && "has-[+li[hidden]:last-child]:border-0",
        detailRow && "ps-5 sm:ps-7",
        unread && "bg-secondary/55",
      )}
    >
      <div data-notice-icon="" className="relative mt-1" aria-hidden>
        <span className="bg-secondary grid size-8 place-items-center rounded-md">
          <Icon className="text-muted-foreground size-4" />
        </span>
        {unread && (
          <span
            data-unread-dot=""
            className="bg-foreground border-background absolute -end-1 -top-1 size-3.5 rounded-full border-2"
          />
        )}
      </div>
      <div className="min-w-0">
        {compact ? (
          <>
            {summary ? (
              <Button
                type="button"
                variant="ghost"
                id={titleId}
                data-notice-primary=""
                aria-expanded={summary.expanded}
                aria-controls={summary.controls}
                onClick={summary.toggle}
                className={cn(
                  "hover:bg-background/70 -ms-1 flex h-auto min-h-11 max-w-full items-center justify-start gap-1 px-1 py-0.5 text-start whitespace-normal has-[>svg]:px-1 sm:min-h-0",
                  unread ? "font-bold" : "font-medium",
                )}
              >
                <span
                  dir="auto"
                  className="leading-snug wrap-break-word sm:line-clamp-2"
                >
                  {notice.title}{" "}
                  <span className="text-muted-foreground font-normal">
                    {"· "}
                    {copy("moreUpdates", { count: summary.updates - 1 })}
                  </span>
                </span>
                <ChevronDown
                  className={summary.expanded ? "rotate-180" : undefined}
                  aria-hidden
                />
              </Button>
            ) : (
              <Link
                id={titleId}
                data-notice-primary=""
                href={destination.href}
                aria-describedby={
                  destination.stored ? `${titleId}-destination` : undefined
                }
                onClick={onOpen}
                className={cn(
                  "focus-visible:ring-ring flex min-h-11 items-center rounded-sm text-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none sm:min-h-0",
                  unread ? "font-bold" : "font-medium",
                )}
              >
                <span
                  dir="auto"
                  className="line-clamp-2 leading-snug wrap-break-word"
                >
                  {notice.title}
                </span>
                {!destination.stored && (
                  <span className="sr-only"> · {label}</span>
                )}
              </Link>
            )}
            {summary?.subject && (
              <p className="text-muted-foreground mt-0.5 text-xs wrap-break-word">
                <bdi>{summary.subject}</bdi>
                {" · "}
                {copy("updates", { count: summary.updates })}
              </p>
            )}
            <p
              dir="auto"
              className="text-muted-foreground line-clamp-2 text-xs wrap-break-word sm:mt-1"
            >
              {preview}
            </p>
            <div className="text-muted-foreground flex flex-wrap items-center gap-x-2 text-xs">
              {summary ? (
                <Link
                  href={destination.href}
                  onClick={onOpen}
                  className="text-foreground focus-visible:ring-ring inline-flex min-h-11 items-center rounded-sm font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none sm:min-h-0"
                >
                  {label}
                </Link>
              ) : destination.stored ? (
                <span id={`${titleId}-destination`} className="font-medium">
                  {label}
                </span>
              ) : null}
              <span className="shrink-0 font-mono">
                <RelativeTime date={notice.createdAt} />
              </span>
            </div>
          </>
        ) : (
          <p
            dir="auto"
            id={titleId}
            className={cn(
              "text-sm leading-snug wrap-break-word",
              unread ? "font-bold" : "font-medium",
            )}
          >
            {notice.title}
          </p>
        )}
        {unread && <span className="sr-only">{t("unread")}</span>}
        {!compact && (
          <div
            dir="auto"
            className="text-muted-foreground [&_a]:text-foreground mt-1 space-y-1.5 text-sm wrap-break-word [&_a]:underline [&_a]:underline-offset-4 [&_a]:focus-visible:outline-2 [&_ol]:list-decimal [&_ol]:ps-4 [&_ul]:list-disc [&_ul]:ps-4"
          >
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                // The explicit destination below already supplies the only link when
                // it matches a link embedded by the notice producer.
                a: ({ href, children }) =>
                  destination.stored && href === destination.href ? (
                    <>{children}</>
                  ) : href &&
                    href.startsWith("/") &&
                    /^\/(?![\\/])/.test(href) ? (
                    <Link href={href} onClick={onOpen}>
                      {children}
                    </Link>
                  ) : (
                    <a href={href} onClick={onOpen}>
                      {children}
                    </a>
                  ),
              }}
            >
              {notice.content}
            </ReactMarkdown>
          </div>
        )}
        {!compact && (
          <>
            <p className="text-muted-foreground mt-2 font-mono text-xs">
              <RelativeTime date={notice.createdAt} />
            </p>
            <div className="flex flex-wrap items-center gap-x-2">
              {(!focused || destination.stored) && (
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="-ms-1.5 min-h-11 max-w-full justify-start px-1.5 text-start whitespace-normal"
                >
                  <Link
                    data-notice-primary={summary ? undefined : ""}
                    href={destination.href}
                    onClick={onOpen}
                  >
                    {label}
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              )}
              {summary && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  data-notice-primary=""
                  aria-expanded={summary.expanded}
                  aria-controls={summary.controls}
                  onClick={summary.toggle}
                  className="text-muted-foreground min-h-11 px-1.5 text-xs"
                >
                  <span dir="auto">{summary.label}</span>
                  <ChevronDown
                    className={summary.expanded ? "rotate-180" : undefined}
                    aria-hidden
                  />
                </Button>
              )}
            </div>
          </>
        )}
      </div>
      <div
        className={cn("flex items-center", !compact && "flex-col sm:flex-row")}
      >
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "text-muted-foreground size-11",
            compact ? "sm:size-8" : "sm:size-9",
          )}
          aria-label={stateLabel}
          aria-describedby={titleId}
          title={stateLabel}
          aria-disabled={pending}
          data-notice-primary={focused && !destination.stored ? "" : undefined}
          onClick={() => {
            if (!pending) onToggle();
          }}
        >
          {unread ? <Check aria-hidden /> : <Mail aria-hidden />}
        </Button>
        {onDelete && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className={cn(
                  "text-muted-foreground size-11",
                  compact ? "sm:size-8" : "sm:size-9",
                )}
                aria-label={copy("noticeActions")}
                aria-describedby={titleId}
                title={copy("noticeActions")}
              >
                <Ellipsis aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="motion-reduce:animate-none"
            >
              <DropdownMenuItem
                disabled={pending}
                onSelect={() => {
                  if (rowRef.current) onDelete(rowRef.current);
                }}
                className="min-h-11 sm:min-h-8"
              >
                <Trash2 aria-hidden />
                {t("delete")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </li>
  );
}

function InboxSkeleton({ compact }: { compact: boolean }) {
  return (
    <div className={cn("space-y-5 py-4", compact && "px-4")} aria-hidden>
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-start gap-3">
          <Skeleton className="size-9 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-2/5" />
            <Skeleton className="h-3 w-4/5" />
            <Skeleton className="h-3 w-16" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** The bell and the full inbox share a feed, read controls, and destinations. */
export function NotificationInbox({
  onClose,
  noticeId,
}: {
  onClose?: () => void;
  noticeId?: string;
}) {
  const t = useTranslations("dashboard.notifications");
  const copy = useTranslations("redesign.notificationsSearch.inbox");
  const common = useTranslations("common");
  const compact = onClose !== undefined;
  const [view, setView] = useState<NotificationView>("all");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [scanLimit, setScanLimit] = useState(AUTOMATIC_SCAN_PAGES);
  const confirm = useConfirm();
  const { pending, setRead, deleteNotices, markAllRead, clear } =
    useNotificationActions();
  const unread = api.notifications.unreadCount.useQuery();
  const knownCount = unread.isError ? undefined : unread.data?.count;
  const emptyUnread = !noticeId && view === "unread" && knownCount === 0;
  const query = api.notifications.list.useInfiniteQuery(
    { limit: NOTIFICATIONS_PAGE_SIZE },
    {
      enabled: !emptyUnread,
      getNextPageParam: (last) => last.nextCursor ?? undefined,
      initialCursor: null,
    },
  );
  const items = (
    query.data?.pages.flatMap((page) => page.notifications) ?? []
  ).filter((notice) => {
    if (noticeId) return notice.id === noticeId;
    if (view === "unread") return !notice.readAt;
    if (view === "mentions") return notice.type === POST_MENTION_NOTIFICATION;
    return true;
  });
  const { fetchNextPage, hasNextPage, isFetching, isFetchNextPageError } =
    query;
  const loadedPages = query.data?.pages.length ?? 0;
  const moreAvailable =
    !emptyUnread && items.length === 0 && hasNextPage && !isFetchNextPageError;
  const searchOlder =
    !!noticeId || view !== "all" || scanLimit > AUTOMATIC_SCAN_PAGES;
  const scanning = moreAvailable && searchOlder && loadedPages < scanLimit;
  const canKeepLooking = moreAvailable && !scanning;
  useEffect(() => {
    if (scanning && !isFetching) void fetchNextPage({ cancelRefetch: false });
  }, [fetchNextPage, isFetching, loadedPages, scanning]);

  const listRef = useRef<HTMLUListElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [focusAfterDelete, setFocusAfterDelete] = useState<{
    removedRow: HTMLLIElement;
    candidates: { id: string | undefined; primary: HTMLElement | null }[];
  } | null>(null);
  const controlsId = useId();
  const resultsId = useId();
  const { viewport, more } = useWholeNotificationRows(compact, listRef, view);
  const groups = groupNotices(items);

  useLayoutEffect(() => {
    if (!focusAfterDelete || focusAfterDelete.removedRow.isConnected) return;
    setFocusAfterDelete(null);

    const visibleRows = notificationRows(listRef.current);
    for (const candidate of focusAfterDelete.candidates) {
      // An expanded group can become a standalone row after a delete.
      const primary = candidate.primary?.isConnected
        ? candidate.primary
        : visibleRows
            .find((row) => row.dataset.noticeId === candidate.id)
            ?.querySelector<HTMLElement>("[data-notice-primary]");
      if (primary) {
        primary.focus();
        return;
      }
    }
    headingRef.current?.focus();
  }, [focusAfterDelete, query.data]);

  function setFilter(next: NotificationView) {
    if (viewport.current) viewport.current.scrollTop = 0;
    setFocusAfterDelete(null);
    setExpanded(null);
    setScanLimit(AUTOMATIC_SCAN_PAGES);
    setView(next);
  }

  async function deleteFromRow(row: HTMLLIElement, notices: Notice[]) {
    const rows = notificationRows(listRef.current);
    const index = rows.indexOf(row);
    const removedIds = new Set(notices.map(({ id }) => id));
    const candidates = [
      ...rows.slice(index + 1),
      ...rows.slice(0, index).reverse(),
    ]
      .filter((item) => !removedIds.has(item.dataset.noticeId ?? ""))
      .map((item) => ({
        id: item.dataset.noticeId,
        primary: item.querySelector<HTMLElement>("[data-notice-primary]"),
      }));

    if (notices.length > 1) {
      const trigger = row.querySelector<HTMLElement>('[aria-haspopup="menu"]');
      let confirmed = false;
      confirmed = await confirm({
        title: copy("deleteGroupTitle"),
        description: copy("deleteGroupDescription", { count: notices.length }),
        confirmLabel: t("delete"),
        destructive: true,
        returnFocus: () =>
          confirmed
            ? (candidates.find(({ primary }) => primary?.isConnected)
                ?.primary ?? headingRef.current)
            : (trigger ?? null),
      });
      if (confirmed) void deleteNotices(notices);
      return;
    }

    if (await deleteNotices(notices)) {
      setFocusAfterDelete({ removedRow: row, candidates });
    }
  }

  function showRow(notice: Notice, detailRow = false) {
    return (
      <InboxRow
        key={notice.id}
        notice={notice}
        compact={compact}
        pending={pending}
        detailRow={detailRow}
        focused={!!noticeId}
        onToggle={() => void setRead([notice], !notice.readAt)}
        onDelete={(row) => void deleteFromRow(row, [notice])}
        onOpen={() => {
          void setRead([notice], true);
          onClose?.();
        }}
      />
    );
  }

  async function confirmClear(
    which: "read" | "all",
    returnFocus?: () => HTMLElement | null,
  ) {
    const read = which === "read";
    const ok = await confirm({
      title: t(read ? "clearReadConfirmTitle" : "clearAllConfirmTitle"),
      description: t(
        read ? "clearReadConfirmDescription" : "clearAllConfirmDescription",
      ),
      confirmLabel: t("clearConfirm"),
      destructive: true,
      returnFocus,
    });
    if (ok) void clear(which);
  }

  const preferences = (
    <Button asChild variant="ghost" size="sm" className="min-h-11">
      <Link href={NOTIFICATION_SETTINGS_HREF} onClick={onClose}>
        <Settings2 aria-hidden />
        {copy("preferences")}
      </Link>
    </Button>
  );
  const headingId = useId();
  const content = (
    <SectionBody
      status={
        emptyUnread
          ? { kind: "empty" }
          : scanning
            ? { kind: "loading" }
            : statusFromQueries(query, {
                isEmpty: items.length === 0 && !isFetchNextPageError,
              })
      }
      skeleton={<InboxSkeleton compact={compact} />}
      empty={
        <EmptyState
          title={
            noticeId
              ? copy("noticeUnavailable")
              : canKeepLooking
                ? copy("noMatchesYet")
                : view === "all"
                  ? t("emptyTitle")
                  : copy(view === "unread" ? "emptyUnread" : "emptyMentions")
          }
          description={
            canKeepLooking
              ? copy("moreNotices")
              : !noticeId && view === "all"
                ? t("emptyDescription")
                : undefined
          }
          className={cn("py-8", compact && "h-full px-4")}
          action={
            canKeepLooking ? (
              <Button
                variant="outline"
                className="min-h-11 shadow-none"
                onClick={() => {
                  viewport.current?.focus();
                  setScanLimit(loadedPages + AUTOMATIC_SCAN_PAGES);
                }}
              >
                {copy("keepLooking")}
              </Button>
            ) : noticeId ? undefined : view !== "all" ? (
              <Button
                variant="ghost"
                className="min-h-11"
                onClick={() => setFilter("all")}
              >
                {copy("showAllNotices")}
              </Button>
            ) : compact ? undefined : (
              <Button
                asChild
                variant="outline"
                className="min-h-11 shadow-none"
              >
                <Link href="/communities">
                  {t("emptyAction")}
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
            )
          }
        />
      }
    >
      <ul ref={listRef}>
        {groups.map(({ key, newest, notices, kind, subject }) => {
          if (notices.length === 1) return showRow(newest);
          const unreadGroup = notices.some((notice) => !notice.readAt);
          const isExpanded = expanded === key;
          const groupId = `${resultsId}-group-${encodeURIComponent(key)}`;
          const groupLabel = copy(`${kind ?? "event"}Updates`, {
            count: notices.length,
          });
          return (
            <Fragment key={key}>
              <InboxRow
                notice={newest}
                compact={compact}
                pending={pending}
                onToggle={() => void setRead(notices, unreadGroup)}
                onDelete={(row) => void deleteFromRow(row, notices)}
                onOpen={() => {
                  void setRead(notices, true);
                  onClose?.();
                }}
                summary={{
                  label: groupLabel,
                  subject,
                  updates: notices.length,
                  unread: unreadGroup,
                  expanded: isExpanded,
                  controls: groupId,
                  toggle: () => setExpanded(isExpanded ? null : key),
                }}
              />
              <li
                role="presentation"
                hidden={!isExpanded}
                className="border-border border-b last:border-0"
              >
                <ul id={groupId}>
                  {isExpanded && notices.map((notice) => showRow(notice, true))}
                </ul>
              </li>
            </Fragment>
          );
        })}
      </ul>
      {(!noticeId || isFetchNextPageError) && (
        <LoadMore
          query={{
            ...query,
            fetchNextPage: () => fetchNextPage({ cancelRefetch: false }),
          }}
          skeleton
          className="pb-3"
        />
      )}
    </SectionBody>
  );

  return (
    <section
      aria-labelledby={headingId}
      className={cn(
        "flex min-w-0 flex-col",
        compact
          ? "max-h-(--radix-popover-content-available-height)"
          : "max-w-4xl",
      )}
    >
      <div
        data-inbox-chrome=""
        className={cn(
          "border-border flex flex-wrap items-center justify-between gap-x-2 border-b",
          compact ? "shrink-0 px-3 py-2 sm:px-4" : "pb-3",
        )}
      >
        <div className="min-w-0 py-1">
          <h2
            id={headingId}
            ref={headingRef}
            tabIndex={-1}
            className={cn(
              "focus-visible:ring-ring rounded-sm font-semibold tracking-tight focus-visible:ring-2 focus-visible:outline-none",
              compact ? "text-lg" : "text-2xl sm:text-3xl",
            )}
          >
            {t("title")}
          </h2>
          <p className="text-muted-foreground text-xs" aria-live="polite">
            {knownCount === undefined
              ? copy("activity")
              : copy("unreadCount", { count: knownCount })}
          </p>
        </div>
        <div className="flex flex-wrap items-center">
          {!compact && preferences}
          {!noticeId && (
            <Button
              variant="ghost"
              size="sm"
              className="aria-disabled:text-muted-foreground min-h-11"
              aria-disabled={pending || knownCount === 0}
              onClick={() => {
                if (!pending && knownCount !== 0) void markAllRead();
              }}
            >
              <CheckCheck aria-hidden />
              {t("markAllRead")}
            </Button>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                id={controlsId}
                variant="ghost"
                size="icon"
                className="size-11"
                aria-label={copy("inboxActions")}
                title={copy("inboxActions")}
              >
                <Ellipsis aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="motion-reduce:animate-none"
            >
              {(["read", "all"] as const)
                .filter((which) => !noticeId || which === "read")
                .map((which) => (
                  <DropdownMenuItem
                    key={which}
                    disabled={pending}
                    className="min-h-11 sm:min-h-8"
                    onSelect={() =>
                      void confirmClear(which, () =>
                        document.getElementById(controlsId),
                      )
                    }
                  >
                    {which === "read" ? (
                      <BellOff aria-hidden />
                    ) : (
                      <Trash2 aria-hidden />
                    )}
                    {t(which === "read" ? "clearRead" : "clearAll")}
                  </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      <div
        data-inbox-chrome=""
        role="group"
        aria-label={copy("filters")}
        className={cn(
          "border-border flex min-h-12 shrink-0 items-center gap-1 border-b py-1",
          compact ? "px-3 sm:px-4" : "",
        )}
      >
        {noticeId ? (
          <Button asChild variant="ghost" className="min-h-11">
            <Link href="/dashboard/notifications">{copy("backToInbox")}</Link>
          </Button>
        ) : (
          NOTIFICATION_VIEWS.map((filter) => (
            <Button
              key={filter}
              type="button"
              variant="ghost"
              size="sm"
              aria-pressed={filter === view}
              aria-controls={resultsId}
              className="aria-pressed:bg-secondary min-h-11 px-3"
              onClick={() => setFilter(filter)}
            >
              {copy(filter)}
            </Button>
          ))
        )}
      </div>
      <div className={cn(compact && "relative min-h-0 overflow-hidden")}>
        <div
          id={resultsId}
          ref={viewport}
          tabIndex={-1}
          className={cn(
            "focus-visible:outline-ring focus-visible:outline-2 focus-visible:-outline-offset-2",
            compact &&
              "relative max-h-[min(54dvh,26rem)] min-h-32 overflow-y-auto overscroll-contain",
            compact && query.isError && "px-3",
          )}
        >
          {content}
        </div>
        {compact && more && (
          <div
            aria-hidden
            className="from-border/70 pointer-events-none absolute inset-x-0 bottom-0 h-3 bg-linear-to-t to-transparent"
          />
        )}
      </div>
      {compact && (
        <div
          data-inbox-chrome=""
          className="border-border flex shrink-0 flex-wrap items-center justify-between gap-x-2 border-t px-2 py-1 sm:px-3"
        >
          {preferences}
          <Button asChild variant="ghost" size="sm" className="min-h-11">
            <Link href="/dashboard/notifications" onClick={onClose}>
              {copy("viewInbox")}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      )}
      {!emptyUnread && query.isPending && (
        <span role="status" className="sr-only">
          {common("loading")}
        </span>
      )}
    </section>
  );
}
