"use client";

import type { MembershipStatus as ViewerMembershipStatus } from "@/server/communities/invite-policy";
import { useContext, useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronUp, Film, LockKeyhole, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Dialog as DialogPrimitive } from "radix-ui";
import { toast } from "sonner";

import { useRequireAuth } from "@/components/auth/auth-required-dialog";
import { CommunityShellJoinContext } from "@/components/communities/extras/extra-action-context";
import {
  extraControls,
  ExtraEmpty,
  ExtraHeading,
  ExtraLoading,
} from "@/components/communities/extras/extra-page";
import { ExtraHomeLink } from "@/components/communities/extras/extra-home-link";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Button } from "@/components/ui/button";
import { usePortalContainer } from "@/components/ui/portal-container";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { Link, useRouter } from "@/i18n/navigation";
import { api } from "@/trpc/react";
import { FeedComments } from "../feed/feed-comments";
import { ReportDialog } from "../feed/report-dialog";
import { JoinButton } from "../join-button";
import { ReelSlide } from "./reel-slide";
import { replaceReelVideo, toggleLikeInPages } from "./reels-state";

type MemberRole = "owner" | "admin" | "moderator" | "member";
type JoinPolicy = "open" | "invite_only" | "approval_required";
type MembershipStatus = ViewerMembershipStatus | null;

/** Reels fetched per page. */
const PAGE_SIZE = 8;
/**
 * How long scrolling must pause before the reel on screen is re-read, for
 * browsers without the `scrollend` event.
 */
const SCROLL_SETTLE_MS = 150;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Typing targets keep their own arrow keys. */
function isEditable(target: EventTarget | null) {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.tagName === "SELECT")
  );
}

/**
 * Full-screen Reels mode: one video per screen with vertical scroll snap.
 *
 * - Controls: swipe and mouse wheel (native snap scrolling), ↑/↓ keys, and
 *   Esc or the close link back to the community page.
 * - It is a modal dialog (Radix), so focus moves in and stays in, the page
 *   behind is hidden from assistive tech, and Esc in a dialog opened on top
 *   (comments, report, sign-in) closes only that one.
 * - Only the current reel and the next one mount a video; the rest show a
 *   thumbnail and download nothing.
 * - Visitors (signed out, or not members) get the sign-in dialog or the Join
 *   prompt from like and comment, never a failing action.
 */
export function ReelsViewer({
  slug,
  startAtPostId,
  currentUserId,
  memberRole,
  membershipStatus,
  joinPolicy,
}: {
  slug: string;
  startAtPostId: number | null;
  currentUserId: string | null;
  memberRole: MemberRole | null;
  membershipStatus: MembershipStatus;
  joinPolicy: JoinPolicy;
}) {
  const t = useTranslations("communities.reels");
  const extra = useTranslations("redesign.communityExtras");
  const redesign = isOpenCommunitiesEnabled();
  const { showsJoin } = useContext(CommunityShellJoinContext);
  const tFeed = useTranslations("communities.feed");
  const router = useRouter();
  const utils = api.useUtils();
  const { promptAuth } = useRequireAuth();
  // The viewer opens in the community look's floating layer, like the
  // sheets and dialogs it opens on top of itself; on `body` it would cover
  // them.
  const portalContainer = usePortalContainer();
  const isMember = !!memberRole;
  const communityPath = `/communities/${slug}`;

  const contentRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const closeRef = useRef<HTMLAnchorElement>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const slides = useRef<Array<HTMLElement | null>>([]);
  /**
   * The reel on screen, by id, plus the slot it was last seen in. The id is
   * the source of truth, so the viewer stays on the same video when the list
   * is replaced (new posts on top) and falls back to the slot, clamped, when
   * that video leaves the list.
   */
  const [current, setCurrent] = useState<{ id: number | null; slot: number }>({
    id: null,
    slot: 0,
  });
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [commentsFor, setCommentsFor] = useState<number | null>(null);
  const [reportFor, setReportFor] = useState<number | null>(null);
  const [joinPromptOpen, setJoinPromptOpen] = useState(false);

  const input = useMemo(
    () => ({ communitySlug: slug, limit: PAGE_SIZE, startAtPostId }),
    [slug, startAtPostId],
  );
  const {
    data,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
  } = api.feed.getReels.useInfiniteQuery(input, {
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    // A refetch re-signs every private link and restarts the video that is
    // playing. Expired links are refreshed one reel at a time instead.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const items = useMemo(
    () => data?.pages.flatMap((page) => page.items) ?? [],
    [data],
  );
  const foundAt =
    current.id === null ? -1 : items.findIndex((r) => r.id === current.id);
  const index =
    foundAt >= 0
      ? foundAt
      : Math.min(current.slot, Math.max(items.length - 1, 0));
  const atLoadedEnd = index === items.length - 1;
  const nextDisabled = atLoadedEnd && !hasNextPage;
  const loadingMore = atLoadedEnd && isFetchingNextPage;

  // Keep `current` pointing at the reel in `index`. When the list was
  // replaced and that reel moved, bring its slide back on screen.
  useEffect(() => {
    const id = items[index]?.id ?? null;
    if (id === current.id && index === current.slot) return;
    if (index !== current.slot) {
      slides.current[index]?.scrollIntoView?.({ block: "start" });
    }
    setCurrent({ id, slot: index });
  }, [items, index, current]);

  useEffect(
    () => () => {
      if (settleTimer.current) clearTimeout(settleTimer.current);
    },
    [],
  );
  const notice = data?.pages[0]?.notice ?? null;
  const inline =
    redesign &&
    (isLoading || (isError && !data) || !!notice || items.length === 0);
  useEffect(() => {
    if (!inline) return;
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]'))
        return;
      router.push(communityPath);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [communityPath, inline, router]);

  const like = api.feed.toggleLike.useMutation({
    onMutate: async ({ postId }) => {
      await utils.feed.getReels.cancel(input);
      const previous = utils.feed.getReels.getInfiniteData(input);
      utils.feed.getReels.setInfiniteData(input, (current) =>
        toggleLikeInPages(current, postId),
      );
      return { previous };
    },
    onError: (_error, _vars, context) => {
      utils.feed.getReels.setInfiniteData(input, context?.previous);
      toast.error(tFeed("toastLikeError"));
    },
  });

  // Joining here changes what this viewer may see and do.
  const wasMember = useRef(isMember);
  useEffect(() => {
    if (isMember && !wasMember.current) void utils.feed.getReels.invalidate();
    wasMember.current = isMember;
  }, [isMember, utils]);

  // Load the next page before the viewer reaches the end.
  useEffect(() => {
    if (
      items.length > 0 &&
      index >= items.length - 2 &&
      hasNextPage &&
      !isFetchingNextPage &&
      !(redesign && isFetchNextPageError)
    ) {
      void fetchNextPage();
    }
  }, [
    index,
    items.length,
    hasNextPage,
    isFetchingNextPage,
    isFetchNextPageError,
    fetchNextPage,
    redesign,
  ]);

  useEffect(() => {
    // A page can finish without adding a reel while Next has focus.
    if (
      redesign &&
      nextDisabled &&
      nextRef.current === document.activeElement
    ) {
      closeRef.current?.focus();
    }
  }, [nextDisabled, redesign]);

  function show(slot: number) {
    if (
      redesign &&
      slot === items.length - 1 &&
      !hasNextPage &&
      nextRef.current === document.activeElement
    ) {
      closeRef.current?.focus();
    } else if (
      redesign &&
      slot === 0 &&
      previousRef.current === document.activeElement
    ) {
      const next = nextRef.current;
      (next && !next.disabled ? next : closeRef.current)?.focus();
    }
    setCurrent({ id: items[slot]?.id ?? null, slot });
  }

  function goTo(next: number) {
    if (redesign && next >= items.length && hasNextPage) {
      if (!isFetchingNextPage) void fetchNextPage({ cancelRefetch: false });
      return;
    }
    const target = Math.max(0, Math.min(next, items.length - 1));
    show(target);
    slides.current[target]?.scrollIntoView?.({
      block: "start",
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }

  function onKeyDown(event: React.KeyboardEvent) {
    // Dialogs opened on top are portalled outside this element, and their
    // key events still bubble here through React; leave those alone.
    const target = event.target as Node | null;
    if (!contentRef.current?.contains(target) || isEditable(event.target)) {
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      goTo(index + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      goTo(index - 1);
    }
  }

  /**
   * Reads which reel the scroller came to rest on. Scroll events in between
   * never move the index, so a smooth scroll started by ↑/↓ is not pulled
   * back by its own first frames, and players do not remount mid-swipe.
   */
  function settle(el: HTMLElement) {
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = null;
    if (el.clientHeight === 0) return;
    const slot = Math.max(
      0,
      Math.min(Math.round(el.scrollTop / el.clientHeight), items.length - 1),
    );
    if (slot !== index) show(slot);
  }

  /**
   * A private link failed: re-sign only that reel and patch it in place.
   * Resolves false (or rejects, if the fetch fails) when no fresh link is
   * coming, so the player shows "Video unavailable" instead of freezing:
   * the video can no longer be watched, or the re-signed link is the same
   * one that failed (links are stable within a signing window, so a network
   * error is not fixed by asking again, and an unchanged `src` never
   * reloads).
   */
  async function refreshVideo(
    postId: number,
    failedUrl: string | undefined,
  ): Promise<boolean> {
    const fresh = await utils.feed.getReels.fetch(
      { communitySlug: slug, startAtPostId: postId, limit: 1 },
      { staleTime: 0 },
    );
    const reel = fresh.items[0];
    const video = reel?.id === postId ? reel.video : null;
    if (!video || video.url === failedUrl) return false;
    utils.feed.getReels.setInfiniteData(input, (cached) =>
      replaceReelVideo(cached, postId, video),
    );
    return true;
  }

  /** Members act; everyone else gets the sign-in dialog or the Join prompt. */
  function asMember(signInIntent: string, action: () => void) {
    if (!currentUserId) promptAuth(signInIntent);
    else if (!isMember) setJoinPromptOpen(true);
    else action();
  }

  function copyLink(postId: number) {
    const url = `${window.location.origin}${window.location.pathname}?v=${postId}`;
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (!clipboard) {
      toast.error(t("copyFailed"));
      return;
    }
    clipboard.writeText(url).then(
      () => toast.success(t("linkCopied")),
      () => toast.error(t("copyFailed")),
    );
  }

  const showHeaderJoin = !isMember && notice !== "members_only";
  const position = (
    <span className="font-mono text-xs tabular-nums" aria-live="polite">
      {items.length > 0 && !notice
        ? t("position", { current: index + 1, total: items.length })
        : null}
    </span>
  );

  if (inline)
    return (
      <div className="max-w-community mx-auto w-full min-w-0 space-y-6 sm:space-y-8">
        <ExtraHeading
          title={t("title")}
          description={extra("reels.description")}
          headingRef={headingRef}
        />
        {isLoading ? (
          <ExtraLoading label={extra("loading")} />
        ) : isError && !data ? (
          <ErrorState
            className={extraControls}
            onRetry={() => void refetch()}
          />
        ) : (
          <ExtraEmpty
            icon={notice === "members_only" ? <LockKeyhole /> : <Film />}
            title={
              notice === "members_only"
                ? t("membersOnly")
                : notice
                  ? t("unavailable")
                  : t("empty")
            }
            description={extra(
              notice === "members_only"
                ? "reels.join"
                : notice
                  ? "reels.unavailable"
                  : "reels.empty",
            )}
            action={
              notice === "members_only" && !isMember && !showsJoin ? (
                <JoinButton
                  slug={slug}
                  joinPolicy={joinPolicy}
                  membershipStatus={membershipStatus}
                  memberRole={memberRole}
                  focusAfterChange={headingRef}
                />
              ) : undefined
            }
          />
        )}
        <ExtraHomeLink slug={slug}>{extra("home")}</ExtraHomeLink>
      </div>
    );

  let body: React.ReactNode;
  if (isLoading) {
    body = (
      <div className="flex h-full items-center justify-center p-6">
        <div className="aspect-[9/16] h-full max-h-[80dvh] animate-pulse rounded-lg bg-white/10 motion-reduce:animate-none" />
      </div>
    );
  } else if (isError && !data) {
    body = (
      <div className="flex h-full items-center justify-center p-6">
        <ErrorState onRetry={() => void refetch()} />
      </div>
    );
  } else if (notice) {
    body = (
      <div className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-base">
          {notice === "members_only" ? t("membersOnly") : t("unavailable")}
        </p>
        {notice === "members_only" && !isMember ? (
          <JoinButton
            slug={slug}
            joinPolicy={joinPolicy}
            membershipStatus={membershipStatus}
            memberRole={memberRole}
          />
        ) : null}
      </div>
    );
  } else if (items.length === 0) {
    body = (
      <div className="flex h-full items-center justify-center p-6">
        <EmptyState title={t("empty")} />
      </div>
    );
  } else {
    body = (
      <div
        className="h-full snap-y snap-mandatory overflow-y-auto overscroll-contain"
        onScroll={(event) => {
          const el = event.currentTarget;
          if (settleTimer.current) clearTimeout(settleTimer.current);
          settleTimer.current = setTimeout(() => settle(el), SCROLL_SETTLE_MS);
        }}
        onScrollEnd={(event) => settle(event.currentTarget)}
      >
        {items.map((reel, i) => (
          <ReelSlide
            key={reel.id}
            ref={(node) => {
              slides.current[i] = node;
            }}
            reel={reel}
            redesign={redesign}
            position={{ current: i + 1, total: items.length }}
            loadVideo={i === index || i === index + 1}
            isCurrent={i === index}
            canReport={
              !!currentUserId &&
              reel.authorId !== currentUserId &&
              !reel.hiddenAt
            }
            likePending={like.isPending && like.variables?.postId === reel.id}
            onLike={() =>
              asMember(t("signInToLike"), () =>
                like.mutate({ postId: reel.id }),
              )
            }
            onComments={() =>
              asMember(t("signInToComment"), () => setCommentsFor(reel.id))
            }
            onCopyLink={() => copyLink(reel.id)}
            onReport={() => setReportFor(reel.id)}
            onVideoExpired={() => refreshVideo(reel.id, reel.video?.url)}
          />
        ))}
      </div>
    );
  }

  return (
    <DialogPrimitive.Root
      open
      onOpenChange={(open) => {
        if (!open) router.push(communityPath);
      }}
    >
      <DialogPrimitive.Portal container={portalContainer}>
        <DialogPrimitive.Content
          ref={contentRef}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            // Focus the viewer itself so ↑/↓ work at once and screen readers
            // announce "Reels" rather than the first button.
            event.preventDefault();
            contentRef.current?.focus();
          }}
          onKeyDown={onKeyDown}
          className="dark fixed inset-0 z-50 bg-black text-white outline-none"
        >
          {!redesign && (
            <DialogPrimitive.Title className="sr-only">
              {t("title")}
            </DialogPrimitive.Title>
          )}
          <header
            className={
              redesign
                ? "pointer-events-none absolute inset-x-0 top-0 z-10 grid gap-3 bg-gradient-to-b from-black/75 to-transparent p-4 pb-10 sm:grid-cols-[minmax(0,1fr)_auto]"
                : "pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-black/75 to-transparent p-4 pb-10"
            }
          >
            {redesign ? (
              <div className="flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1 pr-14 sm:pr-0">
                <DialogPrimitive.Title className="font-community-heading text-lg font-semibold">
                  {t("title")}
                </DialogPrimitive.Title>
                {position}
              </div>
            ) : (
              position
            )}
            <div
              className={
                redesign
                  ? "flex items-center justify-end gap-2 sm:pr-14 [&_[data-slot=invite-response]]:pointer-events-auto max-sm:[&_[data-slot=invite-response]]:flex-wrap max-sm:[&_button]:min-h-11 [&>a]:pointer-events-auto [&>button]:pointer-events-auto"
                  : "pointer-events-auto flex items-center gap-2"
              }
            >
              {showHeaderJoin ? (
                <JoinButton
                  slug={slug}
                  joinPolicy={joinPolicy}
                  membershipStatus={membershipStatus}
                  memberRole={memberRole}
                  size="compact"
                />
              ) : null}
              <Button
                asChild
                variant="ghost"
                size="icon"
                className={cn(
                  "focus-visible:ring-ring size-11 rounded-full bg-black/45 text-white hover:bg-black/65 hover:text-white focus-visible:ring-[3px]",
                  redesign && "absolute top-4 right-4",
                )}
              >
                <Link
                  ref={redesign ? closeRef : undefined}
                  href={communityPath}
                  aria-label={t("close")}
                >
                  <X aria-hidden="true" />
                </Link>
              </Button>
            </div>
            {redesign &&
              (items.length > 1 || (items.length > 0 && hasNextPage)) && (
                <div className="pointer-events-auto flex justify-end gap-1 sm:col-span-2">
                  <p
                    role="status"
                    className="self-center rounded-md bg-black/80 px-2 py-1 text-sm empty:p-0"
                  >
                    {loadingMore
                      ? extra("reels.loadingMore")
                      : atLoadedEnd && isFetchNextPageError && hasNextPage
                        ? extra("reels.loadMoreError")
                        : null}
                  </p>
                  <Button
                    ref={previousRef}
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11 rounded-full bg-black/60 text-white hover:bg-black/80 hover:text-white"
                    aria-label={extra("reels.previous")}
                    disabled={index === 0}
                    onClick={() => goTo(index - 1)}
                  >
                    <ChevronUp aria-hidden="true" />
                  </Button>
                  <Button
                    ref={nextRef}
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-11 rounded-full bg-black/60 text-white hover:bg-black/80 hover:text-white"
                    aria-label={extra("reels.next")}
                    aria-busy={loadingMore || undefined}
                    disabled={nextDisabled}
                    onClick={() => goTo(index + 1)}
                  >
                    {loadingMore ? (
                      <span
                        aria-hidden="true"
                        className="size-4 animate-pulse rounded-md bg-white/30 motion-reduce:animate-none"
                      />
                    ) : (
                      <ChevronDown aria-hidden="true" />
                    )}
                  </Button>
                </div>
              )}
          </header>

          {body}

          <Sheet
            open={commentsFor !== null}
            onOpenChange={(open) => {
              if (!open) setCommentsFor(null);
            }}
          >
            <SheetContent
              side="bottom"
              aria-describedby={undefined}
              className="max-h-[85dvh] overflow-y-auto sm:mx-auto sm:max-w-lg sm:rounded-t-lg"
            >
              <SheetHeader>
                <SheetTitle>{t("commentsTitle")}</SheetTitle>
              </SheetHeader>
              {commentsFor !== null ? (
                <div className="px-4 pb-4">
                  <FeedComments
                    postId={commentsFor}
                    communitySlug={slug}
                    currentUserId={currentUserId ?? undefined}
                    memberRole={memberRole}
                  />
                </div>
              ) : null}
            </SheetContent>
          </Sheet>

          {reportFor !== null ? (
            <ReportDialog
              postId={reportFor}
              open
              onOpenChange={(open) => {
                if (!open) setReportFor(null);
              }}
            />
          ) : null}

          <Dialog
            open={joinPromptOpen && !isMember}
            onOpenChange={setJoinPromptOpen}
          >
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{t("joinTitle")}</DialogTitle>
                <DialogDescription>
                  {joinPolicy === "invite_only"
                    ? t("inviteOnly")
                    : t("joinDescription")}
                </DialogDescription>
              </DialogHeader>
              <div className="flex justify-end">
                <JoinButton
                  slug={slug}
                  joinPolicy={joinPolicy}
                  membershipStatus={membershipStatus}
                  memberRole={memberRole}
                />
              </div>
            </DialogContent>
          </Dialog>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
