"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { ForumReply } from "@/payload-types";
import { LexicalRenderer } from "@/lib/lexical";
import { RoleBadge } from "@/components/forum/role-badge";
import { Badge } from "@/components/ui/badge";
import { RelativeTime } from "@/components/ui/relative-time";
import { roleCanModerateThreads } from "@/lib/communities/thread-moderation";
import { lexicalToPlainText } from "@/server/challenge-engine/lexical";
import {
  DiscussionAvatar,
  DiscussionByline,
  DiscussionMenu,
} from "./discussion-ui";
import { DiscussionEditForm } from "./discussion-edit-form";
import { api } from "@/trpc/react";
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

type ReplyListProps = {
  replies: ForumReply[];
  currentUserId?: string;
  memberRole?: "owner" | "admin" | "moderator" | "member" | null;
  threadSlug: string;
  threadAuthorId?: string;
  redesigned?: boolean;
};

export function ReplyList({
  replies,
  currentUserId,
  memberRole,
  threadSlug,
  threadAuthorId,
  redesigned,
}: ReplyListProps) {
  const t = useTranslations("forum");
  const td = useTranslations("redesign.discussions");
  const confirm = useConfirm();
  const utils = api.useUtils();
  const canModerate = roleCanModerateThreads(memberRole);
  const editButton = useRef<HTMLButtonElement>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");

  const editMutation = api.forum.editReply.useMutation({
    onSuccess: () => {
      toast.success(t("replyEdited"));
      if (redesigned) editButton.current?.focus();
      setEditingId(null);
      void utils.forum.getReplies.invalidate();
    },
    onError: () => {
      if (redesigned) toast.error(td("actionFailed"));
    },
  });

  const deleteMutation = api.forum.deleteReply.useMutation({
    onSuccess: () => {
      toast.success(t("replyDeleted"));
      void utils.forum.getReplies.invalidate();
      void utils.forum.getThread.invalidate({ slug: threadSlug });
      if (redesigned) void utils.forum.getThreads.invalidate();
    },
    onError: () => {
      if (redesigned) toast.error(td("actionFailed"));
    },
  });

  if (replies.length === 0) {
    if (redesigned) {
      return <p className="text-muted-foreground text-sm">{td("noReplies")}</p>;
    }
    return (
      <p className="text-muted-foreground py-6 text-center font-mono text-xs">
        {t("noRepliesYet")}
      </p>
    );
  }

  if (redesigned) {
    return (
      <ol className="divide-border divide-y">
        {replies.map((reply) => {
          const isAuthor = !!currentUserId && currentUserId === reply.authorId;
          const editing = editingId === reply.id;
          return (
            <li key={reply.id} className="flex min-w-0 items-start gap-3 py-4">
              {reply.isDeleted ? (
                <p className="text-muted-foreground text-sm italic">
                  {t("replyDeletedMessage")}
                </p>
              ) : (
                <>
                  <DiscussionAvatar name={reply.authorName} />
                  <div className="min-w-0 flex-1">
                    <DiscussionByline
                      entry={reply}
                      showDate
                      authorMarker={
                        threadAuthorId === reply.authorId ? (
                          <Badge
                            variant="secondary"
                            className="rounded-md font-sans"
                          >
                            {td("author")}
                          </Badge>
                        ) : undefined
                      }
                    />
                    <div className="mt-1.5 text-sm leading-relaxed wrap-anywhere sm:text-base">
                      {editing ? (
                        <DiscussionEditForm
                          content={editContent}
                          onContentChange={setEditContent}
                          onSave={() =>
                            editMutation.mutate({
                              replyId: reply.id,
                              content: editContent,
                            })
                          }
                          onCancel={() => {
                            editButton.current?.focus();
                            setEditingId(null);
                          }}
                          pending={editMutation.isPending}
                        />
                      ) : (
                        <LexicalRenderer content={reply.content} />
                      )}
                    </div>
                  </div>
                  {(isAuthor || canModerate) && (
                    <div className="-mt-2">
                      <DiscussionMenu
                        triggerRef={editing ? editButton : undefined}
                        label={td("replyActions", {
                          author: reply.authorName ?? t("member"),
                        })}
                        onCloseAutoFocus={(event) => {
                          if (editing) event.preventDefault();
                        }}
                      >
                        {isAuthor && (
                          <DropdownMenuItem
                            onSelect={() => {
                              setEditingId(reply.id);
                              setEditContent(lexicalToPlainText(reply.content));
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
                                description: t("deleteReplyConfirm"),
                                destructive: true,
                              })
                            ) {
                              deleteMutation.mutate({ replyId: reply.id });
                            }
                          }}
                        >
                          <Trash2 aria-hidden="true" />
                          {t("delete")}
                        </DropdownMenuItem>
                      </DiscussionMenu>
                    </div>
                  )}
                </>
              )}
            </li>
          );
        })}
      </ol>
    );
  }

  return (
    <div className="space-y-3">
      {replies.map((reply) =>
        reply.isDeleted ? (
          <div
            key={reply.id}
            className="border-border bg-muted rounded-lg border p-3"
          >
            <p className="text-muted-foreground text-sm italic">
              {t("replyDeletedMessage")}
            </p>
          </div>
        ) : (
          <div
            key={reply.id}
            className="border-border bg-muted rounded-lg border p-3"
          >
            <div className="mb-2 flex items-center justify-between">
              <div className="text-muted-foreground flex items-center gap-2 font-mono text-xs tracking-wider">
                <span>{reply.authorName ?? "member"}</span>
                <RoleBadge role={reply.authorRole} />
                <span>&middot;</span>
                {reply.createdAt && <RelativeTime date={reply.createdAt} />}
                {reply.isEdited && (
                  <span className="italic">({t("edited")})</span>
                )}
              </div>
              {(currentUserId === reply.authorId || canModerate) && (
                <DropdownMenu>
                  <DropdownMenuTrigger className="hover:bg-accent rounded p-1">
                    <MoreHorizontal className="text-muted-foreground h-3.5 w-3.5" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {currentUserId === reply.authorId && (
                      <DropdownMenuItem
                        onClick={() => {
                          setEditingId(reply.id);
                          setEditContent("");
                        }}
                      >
                        <Pencil className="mr-2 h-3.5 w-3.5" />
                        {t("edit")}
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuItem
                      className="text-destructive"
                      onClick={async () => {
                        if (
                          await confirm({
                            description: t("deleteReplyConfirm"),
                            destructive: true,
                          })
                        )
                          deleteMutation.mutate({ replyId: reply.id });
                      }}
                    >
                      <Trash2 className="mr-2 h-3.5 w-3.5" />
                      {t("delete")}
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              )}
            </div>
            {editingId === reply.id ? (
              <div className="space-y-2">
                <textarea
                  value={editContent}
                  onChange={(e) => setEditContent(e.target.value)}
                  rows={3}
                  className="border-border w-full rounded-md border px-3 py-2 text-sm"
                />
                <div className="flex gap-2">
                  <button
                    onClick={() =>
                      editMutation.mutate({
                        replyId: reply.id,
                        content: editContent,
                      })
                    }
                    disabled={editMutation.isPending}
                    className="bg-primary text-primary-foreground rounded-md px-3 py-1 text-xs font-semibold"
                  >
                    {t("save")}
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="rounded-md border px-3 py-1 text-xs"
                  >
                    {t("cancel")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-foreground text-sm leading-relaxed">
                <LexicalRenderer content={reply.content} />
              </div>
            )}
          </div>
        ),
      )}
    </div>
  );
}
