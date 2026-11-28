"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { useTranslations } from "next-intl";
import { ArrowLeft, MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { roleCanModerateThreads } from "@/lib/communities/thread-moderation";
import { api } from "@/trpc/react";
import { Link } from "@/i18n/navigation";
import { LexicalRenderer } from "@/lib/lexical";
import { RoleBadge } from "@/components/forum/role-badge";
import { ReplyList } from "@/components/forum/reply-list";
import { ReplyForm } from "@/components/forum/reply-form";
import { useSiteShell } from "@/components/site-chrome-gate";
import {
  useInitialAuthUser,
  usePageDocumentAuthUser,
} from "@/components/auth/session-provider";
import { documentAuthUser } from "@/server/better-auth/hub-session";
import { lexicalToPlainText } from "@/server/challenge-engine/lexical";
import { Skeleton } from "@/components/ui/skeleton";
import { ForumBackLink } from "./discussion-ui";
import { ThreadActions } from "./thread-actions";
import { ThreadConversation, conversationFrame } from "./thread-conversation";
import { DiscussionEditForm } from "./discussion-edit-form";
import { authClient } from "@/server/better-auth/client";
import { Badge } from "@/components/ui/badge";
import { RelativeTime } from "@/components/ui/relative-time";
import { SectionLabel } from "@/components/ui/section-label";
import { ErrorState } from "@/components/ui/error-state";
import { useConfirm } from "@/components/confirm-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

type ThreadDetailProps = {
  slug: string;
  memberRole?: "owner" | "admin" | "moderator" | "member" | null;
  communitySlug?: string;
};

export function ThreadDetail({
  slug,
  memberRole,
  communitySlug,
}: ThreadDetailProps) {
  const backHref = (
    communitySlug ? `/communities/${communitySlug}/forum` : "/forum"
  ) as never;
  const t = useTranslations("forum");
  const td = useTranslations("redesign.discussions");
  const shell = useSiteShell();
  const redesigned = shell === "community" || shell === "hub";
  const confirm = useConfirm();
  const viewCountedRef = useRef(false);
  const actionsRef = useRef<HTMLButtonElement>(null);
  const utils = api.useUtils();
  const canModerate = roleCanModerateThreads(memberRole);

  const { data: session } = authClient.useSession();
  const documentUser = documentAuthUser(
    useInitialAuthUser(),
    usePageDocumentAuthUser(),
    session?.user,
  );
  const user = redesigned ? documentUser : session?.user;

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  const {
    data: thread,
    isLoading: threadLoading,
    isError: threadError,
    refetch: refetchThread,
  } = api.forum.getThread.useQuery({ slug });

  const {
    data: replies = [],
    isLoading: repliesLoading,
    isError: repliesError,
    refetch: refetchReplies,
  } = api.forum.getReplies.useQuery(
    { threadId: thread?.id ?? 0 },
    { enabled: !!thread },
  );

  const { data: memberships } = api.communities.getMyCommunities.useQuery(
    undefined,
    {
      enabled: redesigned && !communitySlug && !!thread?.communityId && !!user,
    },
  );
  const rulesCommunitySlug =
    communitySlug ??
    memberships?.find(
      (membership) => membership.communityId === thread?.communityId,
    )?.slug;

  const incrementView = api.forum.incrementViewCount.useMutation();

  const pinMutation = api.forum.pinThread.useMutation({
    onSuccess: () => void utils.forum.getThread.invalidate({ slug }),
  });

  const lockMutation = api.forum.lockThread.useMutation({
    onSuccess: () => void utils.forum.getThread.invalidate({ slug }),
  });

  const editMutation = api.forum.editThread.useMutation({
    onSuccess: () => {
      toast.success(t("threadEdited"));
      setIsEditing(false);
      if (redesigned) actionsRef.current?.focus();
      void utils.forum.getThread.invalidate({ slug });
      if (redesigned) void utils.forum.getThreads.invalidate();
    },
    onError: () => {
      if (redesigned) toast.error(td("actionFailed"));
    },
  });

  const deleteMutation = api.forum.deleteThread.useMutation({
    onSuccess: () => {
      toast.success(t("threadDeleted"));
      void utils.forum.getThread.invalidate({ slug });
      if (redesigned) void utils.forum.getThreads.invalidate();
    },
    onError: () => {
      if (redesigned) toast.error(td("actionFailed"));
    },
  });

  const isAuthor = !!(
    user?.id &&
    thread?.authorId &&
    user.id === thread.authorId
  );

  // Increment view count once on mount when thread loads
  useEffect(() => {
    if (thread && !viewCountedRef.current) {
      viewCountedRef.current = true;
      incrementView.mutate({ threadId: thread.id });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thread?.id]);

  if (redesigned) {
    return (
      <div
        className={cn(
          conversationFrame,
          "pt-1",
          !communitySlug && "px-4 pt-5 sm:px-6 lg:pt-8",
        )}
      >
        <ForumBackLink href={backHref} />
        {threadLoading ? (
          <div aria-busy="true" className="mt-5 space-y-4">
            <Skeleton className="h-5 w-20" />
            <Skeleton className="h-10 w-3/4" />
            <div className="flex items-center gap-3">
              <Skeleton className="size-10 rounded-full" />
              <Skeleton className="h-4 w-40" />
            </div>
            <Skeleton className="h-20 w-full" />
          </div>
        ) : threadError ? (
          <ErrorState
            onRetry={() => void refetchThread()}
            className="[&_button]:min-h-11"
          />
        ) : !thread ? (
          <p className="text-muted-foreground mt-8 text-sm">
            {td("threadMissing")}
          </p>
        ) : (
          <ThreadConversation
            thread={thread}
            communitySlug={rulesCommunitySlug}
            user={user}
            actions={
              (canModerate || isAuthor) && !thread.isDeleted ? (
                <ThreadActions
                  thread={thread}
                  canModerate={canModerate}
                  triggerRef={actionsRef}
                  onCloseAutoFocus={(event) => {
                    if (isEditing) event.preventDefault();
                  }}
                >
                  {isAuthor && (
                    <DropdownMenuItem
                      onSelect={() => {
                        setEditTitle(thread.title);
                        setEditContent(lexicalToPlainText(thread.content));
                        setIsEditing(true);
                      }}
                    >
                      <Pencil aria-hidden="true" />
                      {t("edit")}
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    variant="destructive"
                    disabled={deleteMutation.isPending}
                    onSelect={async () => {
                      if (
                        await confirm({
                          description: t("deleteThreadConfirm"),
                          destructive: true,
                        })
                      ) {
                        deleteMutation.mutate({ threadId: thread.id });
                      }
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                    {t("delete")}
                  </DropdownMenuItem>
                </ThreadActions>
              ) : undefined
            }
            editor={
              isEditing ? (
                <DiscussionEditForm
                  title={editTitle}
                  content={editContent}
                  onTitleChange={setEditTitle}
                  onContentChange={setEditContent}
                  onSave={() =>
                    editMutation.mutate({
                      threadId: thread.id,
                      title: editTitle,
                      content: editContent,
                    })
                  }
                  onCancel={() => {
                    setIsEditing(false);
                    actionsRef.current?.focus();
                  }}
                  pending={editMutation.isPending}
                />
              ) : undefined
            }
            replies={
              repliesLoading ? (
                <div aria-busy="true" className="divide-border divide-y">
                  {Array.from({ length: 2 }, (_, i) => (
                    <div key={i} className="flex gap-3 py-4">
                      <Skeleton className="size-8 shrink-0 rounded-full" />
                      <div className="w-2/3 space-y-2">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-5 w-full" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : repliesError ? (
                <ErrorState
                  onRetry={() => void refetchReplies()}
                  className="py-6 [&_button]:min-h-11"
                />
              ) : (
                <ReplyList
                  replies={replies}
                  currentUserId={user?.id}
                  memberRole={memberRole}
                  threadSlug={slug}
                  threadAuthorId={thread.authorId}
                  redesigned
                />
              )
            }
          />
        )}
      </div>
    );
  }

  // Loading state
  if (threadLoading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-6 sm:px-12 sm:py-8">
        <Link
          href={backHref}
          className="text-muted-foreground hover:text-foreground font-mono text-xs tracking-wider transition-colors"
        >
          <ArrowLeft className="mr-1 inline h-3 w-3" />
          {t("backToForum")}
        </Link>
        <div className="mt-8 space-y-3">
          <div className="bg-muted h-6 w-2/3 animate-pulse rounded" />
          <div className="bg-muted h-4 w-1/3 animate-pulse rounded" />
          <div className="bg-muted mt-4 h-32 animate-pulse rounded-lg" />
        </div>
      </div>
    );
  }

  // Thread fetch failed — distinguish from "not found" with a retryable error.
  if (threadError) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-6 sm:px-12 sm:py-8">
        <Link
          href={backHref}
          className="text-muted-foreground hover:text-foreground font-mono text-xs tracking-wider transition-colors"
        >
          <ArrowLeft className="mr-1 inline h-3 w-3" />
          {t("backToForum")}
        </Link>
        <ErrorState onRetry={() => void refetchThread()} />
      </div>
    );
  }

  // Thread not found (should not happen due to server-side check, but just in case)
  if (!thread) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-6 sm:px-12 sm:py-8">
        <Link
          href={backHref}
          className="text-muted-foreground hover:text-foreground font-mono text-xs tracking-wider transition-colors"
        >
          {t("backToForum")}
        </Link>
        <p className="text-muted-foreground mt-8 font-mono text-xs">
          Thread not found.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-6 sm:px-12 sm:py-8">
      {/* Back link */}
      <Link
        href={backHref}
        className="text-muted-foreground hover:text-foreground font-mono text-xs tracking-wider transition-colors"
      >
        {t("backToForum")}
      </Link>

      {/* Thread header */}
      <div className="mt-6">
        <h1 className="text-foreground text-2xl font-semibold tracking-tight">
          {thread.isPinned && (
            <span className="text-primary mr-1.5 font-mono text-xs font-semibold">
              {t("pinned").toUpperCase()}
            </span>
          )}
          {thread.title}
        </h1>
        <div className="text-muted-foreground mt-2 flex items-center gap-2 font-mono text-xs tracking-widest uppercase">
          {/* Post type is categorical, not a status → neutral Badge. */}
          <Badge
            variant="secondary"
            className="rounded px-1.5 py-0.5 font-semibold"
          >
            {t(thread.category)}
          </Badge>
          <span>&middot;</span>
          {thread.createdAt && <RelativeTime date={thread.createdAt} />}
          {thread.isEdited && (
            <span className="text-muted-foreground italic">
              ({t("edited")})
            </span>
          )}
          {thread.authorName && (
            <>
              <span>&middot;</span>
              <span className="normal-case">{thread.authorName}</span>
              <RoleBadge role={thread.authorRole} />
            </>
          )}
        </div>

        {/* Actions menu */}
        {(canModerate || isAuthor) && !thread.isDeleted && (
          <div className="mt-3">
            <DropdownMenu>
              <DropdownMenuTrigger className="border-border text-muted-foreground hover:bg-accent rounded border px-2 py-1 font-mono text-xs font-semibold tracking-wider uppercase">
                <MoreHorizontal className="h-3.5 w-3.5" />
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {canModerate && (
                  <>
                    <DropdownMenuItem
                      onClick={() =>
                        pinMutation.mutate({
                          threadId: thread.id,
                          isPinned: !thread.isPinned,
                        })
                      }
                    >
                      {thread.isPinned ? t("unpinThread") : t("pinThread")}
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onClick={() =>
                        lockMutation.mutate({
                          threadId: thread.id,
                          isLocked: !thread.isLocked,
                        })
                      }
                    >
                      {thread.isLocked ? t("unlockThread") : t("lockThread")}
                    </DropdownMenuItem>
                  </>
                )}
                {isAuthor && (
                  <DropdownMenuItem
                    onClick={() => {
                      setEditTitle(thread.title);
                      setEditContent("");
                      setIsEditing(true);
                    }}
                  >
                    <Pencil className="mr-2 h-3.5 w-3.5" />
                    {t("edit")}
                  </DropdownMenuItem>
                )}
                {(isAuthor || canModerate) && (
                  <DropdownMenuItem
                    className="text-destructive"
                    onClick={async () => {
                      if (
                        await confirm({
                          description: t("deleteThreadConfirm"),
                          destructive: true,
                        })
                      )
                        deleteMutation.mutate({ threadId: thread.id });
                    }}
                  >
                    <Trash2 className="mr-2 h-3.5 w-3.5" />
                    {t("delete")}
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {thread.isLocked && (
        <div className="bg-warning/15 text-warning mt-4 rounded-lg p-3 text-center text-sm">
          {t("threadLocked")}
        </div>
      )}

      {/* Thread content */}
      {thread.isDeleted ? (
        <div className="border-border bg-muted text-muted-foreground mt-6 rounded-lg border p-5 text-center text-sm italic">
          {t("threadDeletedMessage")}
        </div>
      ) : isEditing ? (
        <div className="mt-6 space-y-3">
          <input
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="border-border w-full rounded-md border px-3 py-2 text-sm font-medium"
          />
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            rows={6}
            className="border-border w-full rounded-md border px-3 py-2 text-sm"
          />
          <div className="flex gap-2">
            <button
              onClick={() =>
                editMutation.mutate({
                  threadId: thread.id,
                  title: editTitle,
                  content: editContent,
                })
              }
              disabled={editMutation.isPending}
              className="bg-primary text-primary-foreground rounded-md px-4 py-1.5 text-xs font-semibold"
            >
              {t("save")}
            </button>
            <button
              onClick={() => setIsEditing(false)}
              className="rounded-md border px-4 py-1.5 text-xs"
            >
              {t("cancel")}
            </button>
          </div>
        </div>
      ) : (
        <div className="border-border bg-card text-foreground mt-6 rounded-lg border p-5 text-sm leading-relaxed">
          <LexicalRenderer content={thread.content} />
        </div>
      )}

      {/* Divider */}
      <div className="border-border my-8 border-t" />

      {/* Replies section */}
      <SectionLabel bordered={false} className="mb-4">
        {t("replies", { count: replies.length })}
      </SectionLabel>

      {repliesLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="bg-muted h-20 animate-pulse rounded-lg" />
          ))}
        </div>
      ) : repliesError ? (
        // Replies are supplementary to the thread — surface an inline error
        // rather than letting a failed fetch read as "no replies"
        // (No-Silent-Failure). ErrorState carries bilingual common defaults.
        <ErrorState />
      ) : (
        <ReplyList
          replies={replies}
          currentUserId={session?.user?.id}
          memberRole={memberRole}
          threadSlug={slug}
        />
      )}

      {/* Reply form */}
      <ReplyForm threadId={thread.id} isLocked={thread.isLocked ?? false} />
    </div>
  );
}
