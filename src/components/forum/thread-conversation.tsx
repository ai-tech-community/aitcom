"use client";

import { Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import { LexicalRenderer } from "@/lib/lexical";
import type { ForumReplyActivity } from "@/server/communities/live-forum-replies";
import type { ForumThread } from "@/payload-types";
import { SectionLabel } from "@/components/ui/section-label";
import {
  DiscussionAvatar,
  DiscussionByline,
  ThreadActivity,
  ThreadLabels,
  ThreadViewCount,
} from "./discussion-ui";
import { ReplyForm } from "./reply-form";

export const conversationFrame = "mx-auto min-w-0 max-w-3xl pb-10";

export function ThreadConversation({
  thread,
  communitySlug,
  user,
  actions,
  editor,
  replies,
}: {
  thread: ForumThread & { lastReply?: ForumReplyActivity | null };
  communitySlug?: string;
  user?: { id: string; name?: string | null } | null;
  actions?: React.ReactNode;
  editor?: React.ReactNode;
  replies: React.ReactNode;
}) {
  const t = useTranslations("forum");
  const td = useTranslations("redesign.discussions");

  return (
    <>
      <article
        aria-labelledby="forum-thread-title"
        className="border-border mt-3 border-b pb-6 sm:mt-5 sm:pb-8"
      >
        <header>
          <ThreadLabels thread={thread} />
          <div className="mt-3 flex items-start justify-between gap-2">
            <h1
              id="forum-thread-title"
              dir="auto"
              className="font-community-heading text-foreground min-w-0 text-3xl leading-tight font-semibold tracking-tight wrap-anywhere sm:text-4xl"
            >
              {thread.title}
            </h1>
            {actions}
          </div>
          <div className="mt-4 flex min-w-0 items-center gap-3">
            <DiscussionAvatar name={thread.authorName} large />
            <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-1">
              <DiscussionByline entry={thread} showDate />
              <ThreadViewCount count={thread.viewCount} />
            </div>
          </div>
        </header>
        {thread.isDeleted ? (
          <p className="text-muted-foreground mt-5 text-sm italic">
            {t("threadDeletedMessage")}
          </p>
        ) : editor ? (
          <div className="mt-5">{editor}</div>
        ) : (
          <div className="text-foreground mt-5 max-w-prose text-base leading-relaxed wrap-anywhere sm:text-lg sm:leading-relaxed">
            <LexicalRenderer content={thread.content} />
          </div>
        )}
        <div className="mt-4">
          {thread.isLocked ? (
            <p className="border-border bg-muted text-foreground flex items-start gap-2.5 rounded-md border px-3 py-3 text-sm font-medium">
              <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              {td("discussionClosed")}
            </p>
          ) : (
            <ReplyForm
              key={`${thread.id}:${user?.id ?? ""}`}
              redesigned
              user={user}
              threadId={thread.id}
              communitySlug={communitySlug}
            />
          )}
        </div>
      </article>

      <section aria-labelledby="forum-replies-heading" className="pt-3 sm:pt-4">
        <div className="py-2">
          <SectionLabel bordered={false} id="forum-replies-heading">
            {t("replies", { count: thread.replyCount ?? 0 })}
          </SectionLabel>
          <div className="mt-1">
            <ThreadActivity
              createdAt={thread.createdAt}
              lastReply={thread.lastReply}
            />
          </div>
        </div>
        {replies}
      </section>
    </>
  );
}
