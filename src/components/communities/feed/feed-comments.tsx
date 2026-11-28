"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { useConfirm } from "@/components/confirm-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { MemberHoverName } from "@/components/members/member-hover-name";
import { RelativeTime } from "@/components/ui/relative-time";
import { getInitials } from "@/lib/avatar";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, Loader2, Pencil, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { SectionLabel } from "@/components/ui/section-label";
import { toast } from "sonner";

interface FeedCommentsProps {
  postId: number;
  communitySlug: string;
  currentUserId?: string;
  signInToComment?: () => void;
  memberRole?: "owner" | "admin" | "moderator" | "member" | null;
}

export function FeedComments({
  postId,
  communitySlug,
  currentUserId,
  memberRole,
  signInToComment,
}: FeedCommentsProps) {
  const t = useTranslations("communities.feed");
  const td = useTranslations("redesign.discussions");
  const tCard = useTranslations("memberCard");
  const utils = api.useUtils();
  const confirm = useConfirm();
  const redesigned = !!signInToComment;
  const [newComment, setNewComment] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");

  const isPrivileged =
    memberRole === "owner" ||
    memberRole === "admin" ||
    memberRole === "moderator";

  const {
    data: comments = [],
    isLoading,
    isError,
    refetch,
  } = api.feed.getComments.useQuery({
    postId,
  });

  const addComment = api.feed.addComment.useMutation({
    onSuccess: () => {
      toast.success(t("commentCreated"));
      setNewComment("");
      void utils.feed.getComments.invalidate({ postId });
      void utils.feed.getFeed.invalidate({ communitySlug });
      // The comment count also shows on the Overview and on Home.
      void utils.feed.getActivity.invalidate({ communitySlug });
      void utils.feed.getHomeActivity.invalidate();
    },
    onError: () => {
      if (!redesigned) toast.error(t("toastCommentAddError"));
    },
  });

  const editComment = api.feed.editComment.useMutation({
    onSuccess: () => {
      toast.success(t("commentEdited"));
      setEditingId(null);
      void utils.feed.getComments.invalidate({ postId });
    },
    onError: () => toast.error(t("toastCommentUpdateError")),
  });

  const deleteComment = api.feed.deleteComment.useMutation({
    onSuccess: () => {
      toast.success(t("commentDeleted"));
      void utils.feed.getComments.invalidate({ postId });
      void utils.feed.getFeed.invalidate({ communitySlug });
      // The comment count also shows on the Overview and on Home.
      void utils.feed.getActivity.invalidate({ communitySlug });
      void utils.feed.getHomeActivity.invalidate();
    },
    onError: () => toast.error(t("toastCommentDeleteError")),
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 2 }).map((_, i) => (
          <div key={i} className="flex items-start gap-2">
            <Skeleton className="mt-0.5 size-6 shrink-0 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-2.5 w-24" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (isError) {
    return <ErrorState onRetry={() => void refetch()} className="px-0 py-6" />;
  }

  return (
    <div className="space-y-3">
      {redesigned && (
        <SectionLabel bordered={false} as="h3">
          {td("comments")}
        </SectionLabel>
      )}
      {redesigned && !comments.length && (
        <p className="text-muted-foreground text-sm">{td("noComments")}</p>
      )}
      {/* Comment list */}
      {comments.map((comment) => {
        const isAuthor = !!currentUserId && comment.authorId === currentUserId;
        const canModify = isAuthor || isPrivileged;
        const initials = getInitials(comment.authorName ?? "?");

        if (comment.isDeleted) {
          return (
            <p
              key={comment.id}
              className={cn(
                "text-muted-foreground text-xs",
                !redesigned && "font-mono",
              )}
            >
              {t("commentDeletedMessage")}
            </p>
          );
        }

        return (
          <div
            key={comment.id}
            className={cn("flex items-start gap-2", redesigned && "gap-3")}
          >
            <Avatar
              className={cn("mt-0.5 size-6 shrink-0", redesigned && "size-8")}
            >
              {comment.authorImage ? (
                <AvatarImage src={comment.authorImage} alt="" />
              ) : null}
              <AvatarFallback className="text-xs">{initials}</AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-1">
                <div
                  className={redesigned ? "min-w-0 wrap-anywhere" : undefined}
                >
                  <MemberHoverName
                    className={redesigned ? "text-sm font-medium" : "text-xs"}
                    member={{
                      userId: comment.authorId,
                      name: comment.authorName ?? tCard("fallback"),
                      image: comment.authorImage,
                      card: comment.authorCard,
                    }}
                  />
                  <span className="text-muted-foreground ml-1.5 text-xs">
                    <RelativeTime
                      date={comment.createdAt}
                      className="text-xs"
                    />
                    {comment.isEdited ? ` · (${t("edited")})` : ""}
                  </span>
                </div>
                {canModify && currentUserId ? (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button
                        variant="ghost"
                        size="icon"
                        className={cn(
                          "size-5 shrink-0",
                          redesigned && "size-11 sm:size-8",
                        )}
                        aria-label={
                          redesigned
                            ? td("commentActions", {
                                author: comment.authorName ?? tCard("fallback"),
                              })
                            : undefined
                        }
                      >
                        <MoreHorizontal className="size-3" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="end"
                      className={
                        redesigned
                          ? "motion-reduce:animate-none [&_[role=menuitem]]:min-h-11 sm:[&_[role=menuitem]]:min-h-8"
                          : undefined
                      }
                    >
                      {isAuthor && (
                        <DropdownMenuItem
                          onClick={() => {
                            setEditContent(comment.content);
                            setEditingId(comment.id);
                          }}
                        >
                          <Pencil className="mr-2 h-3.5 w-3.5" />
                          {t("edit")}
                        </DropdownMenuItem>
                      )}
                      <DropdownMenuItem
                        className="text-destructive focus:text-destructive"
                        onClick={async () => {
                          if (
                            await confirm({
                              description: t("deleteCommentConfirm"),
                              destructive: true,
                            })
                          ) {
                            deleteComment.mutate({ commentId: comment.id });
                          }
                        }}
                      >
                        <Trash2 className="mr-2 h-3.5 w-3.5" />
                        {t("delete")}
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                ) : null}
              </div>

              {editingId === comment.id ? (
                <div className="mt-1 space-y-1.5">
                  <Textarea
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                    maxLength={1000}
                    rows={2}
                    className={cn(
                      "resize-none text-sm",
                      redesigned && "text-base shadow-none sm:text-sm",
                    )}
                    aria-label={redesigned ? td("editComment") : undefined}
                    dir={redesigned ? "auto" : undefined}
                    readOnly={redesigned ? editComment.isPending : undefined}
                    autoFocus
                  />
                  <div className="flex gap-1.5">
                    <Button
                      size="sm"
                      className={cn(
                        "h-7 text-xs",
                        redesigned && "min-h-11 text-sm sm:min-h-8",
                      )}
                      variant={redesigned ? "ink" : "default"}
                      onClick={() =>
                        editComment.mutate({
                          commentId: comment.id,
                          content: editContent.trim(),
                        })
                      }
                      disabled={!editContent.trim() || editComment.isPending}
                    >
                      {t("save")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className={cn(
                        "h-7 text-xs",
                        redesigned && "min-h-11 text-sm sm:min-h-8",
                      )}
                      onClick={() => setEditingId(null)}
                    >
                      {t("cancel")}
                    </Button>
                  </div>
                </div>
              ) : (
                <p
                  dir="auto"
                  className="mt-0.5 text-sm [overflow-wrap:anywhere] whitespace-pre-wrap"
                >
                  {comment.content}
                </p>
              )}
            </div>
          </div>
        );
      })}

      {/* New comment form */}
      {redesigned ? (
        currentUserId ? (
          <form
            aria-label={td("writeComment")}
            aria-busy={addComment.isPending}
            className="border-border space-y-2 border-t pt-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!addComment.isPending && newComment.trim()) {
                addComment.mutate({ postId, content: newComment.trim() });
              }
            }}
          >
            <Textarea
              aria-label={td("writeComment")}
              placeholder={td("writeComment")}
              value={newComment}
              onChange={(event) => setNewComment(event.target.value)}
              maxLength={1000}
              rows={2}
              readOnly={addComment.isPending}
              dir="auto"
              className="resize-y shadow-none"
            />
            {addComment.isError && (
              <p role="alert" className="text-destructive text-sm">
                {t("toastCommentAddError")}
              </p>
            )}
            <Button
              type="submit"
              variant="ink"
              className="min-h-11 motion-reduce:transition-none sm:min-h-9"
              disabled={!newComment.trim() || addComment.isPending}
            >
              {addComment.isPending
                ? td("postingComment")
                : addComment.isError
                  ? td("retryComment")
                  : t("post")}
            </Button>
          </form>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="min-h-11 shadow-none"
            onClick={signInToComment}
          >
            {td("signInToComment")}
          </Button>
        )
      ) : currentUserId ? (
        <div className="flex items-start gap-2 pt-1">
          <Avatar className="mt-0.5 size-6 shrink-0">
            <AvatarFallback className="text-xs">Y</AvatarFallback>
          </Avatar>
          <div className="flex-1 space-y-1.5">
            <Textarea
              placeholder={t("commentPlaceholder")}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              maxLength={1000}
              rows={2}
              className="resize-none text-sm"
            />
            <Button
              size="sm"
              className="h-7 text-xs"
              onClick={() => {
                if (newComment.trim()) {
                  addComment.mutate({ postId, content: newComment.trim() });
                }
              }}
              disabled={!newComment.trim() || addComment.isPending}
            >
              {addComment.isPending ? (
                <Loader2 className="mr-1 size-3 animate-spin" />
              ) : null}
              {t("post")}
            </Button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
