"use client";

import { useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AlertCircle, ArrowUpRight } from "lucide-react";
import { useRulesModal } from "@/components/community/rules-provider";
import { postDraftKey, readPostDraft, writePostDraft } from "@/lib/post-drafts";
import { Button } from "@/components/ui/button";
import { DiscussionAvatar } from "./discussion-ui";
import { DiscussionEditor } from "./discussion-editor";
import { api } from "@/trpc/react";
import { authClient } from "@/server/better-auth/client";
import { useRequireAuth } from "@/components/auth/auth-required-dialog";
import { toast } from "sonner";
import { MarkdownToolbar } from "./markdown-toolbar";
import type { AppLocale } from "@/i18n/messages";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

type ReplyFormProps = {
  threadId: number;
  isLocked?: boolean;
  redesigned?: boolean;
  user?: { id: string; name?: string | null } | null;
  communitySlug?: string;
};

export function ReplyForm({
  threadId,
  isLocked = false,
  redesigned,
  user,
  communitySlug,
}: ReplyFormProps) {
  const t = useTranslations("forum");
  const td = useTranslations("redesign.discussions");
  const locale = useLocale() as AppLocale;
  const { openRulesModal } = useRulesModal();
  const tRules = useTranslations("community.rules");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [content, setContent] = useState("");
  const [focused, setFocused] = useState(false);
  const { data: session } = authClient.useSession();
  const { promptAuth } = useRequireAuth();
  const utils = api.useUtils();
  const draftKey =
    redesigned && user
      ? postDraftKey(user.id, `forum-reply:${threadId}`)
      : null;

  useEffect(() => {
    if (draftKey) setContent(readPostDraft(draftKey)?.text ?? "");
  }, [draftKey]);

  const replyMutation = api.forum.addReply.useMutation({
    onSuccess: (_reply, submitted) => {
      if (
        draftKey &&
        readPostDraft(draftKey)?.text.trim() === submitted.content
      ) {
        writePostDraft(draftKey, null);
      }
      setContent("");
      void utils.forum.getReplies.invalidate({ threadId });
      void utils.forum.getThreads.invalidate();
      toast.success(t("replyPosted"));
      if (redesigned) void utils.forum.getThread.invalidate();
    },
    onError: (err) => {
      if (redesigned) return;
      if (err.message === "RULES_NOT_ACCEPTED") {
        toast.error(tRules("mustAccept"));
        return;
      }
      toast.error(err.message.trim() ? err.message : t("replyFailed"));
    },
  });

  // The rules dialog invalidates getRules after acceptance.
  const rulesRejected = replyMutation.error?.message === "RULES_NOT_ACCEPTED";
  const rulesStatus = api.forum.getRules.useQuery(
    { communitySlug: communitySlug ?? "ait", locale },
    { enabled: !!(redesigned && user && rulesRejected), staleTime: 0 },
  );

  if (redesigned) {
    const pending = replyMutation.isPending;
    const error = replyMutation.error;
    const needsRules =
      rulesRejected &&
      (!rulesStatus.isSuccess ||
        rulesStatus.isFetching ||
        !rulesStatus.data?.hasAccepted);
    const closed = error?.message === "This thread is locked";
    const needsMembership =
      error?.message === "Must be an active community member";
    const unavailable = error?.data?.code === "NOT_FOUND";
    const needsSignIn = error?.data?.code === "UNAUTHORIZED";
    const blocked =
      needsRules || closed || needsMembership || unavailable || needsSignIn;
    const canSubmit = !pending && !blocked && !!content.trim();
    const showError = replyMutation.isError && (!rulesRejected || needsRules);
    let failureMessage = error?.message.trim()
      ? error.message
      : t("replyFailed");
    if (needsRules) failureMessage = tRules("mustAccept");
    else if (closed) failureMessage = td("discussionClosed");
    else if (needsMembership) failureMessage = td("replyNeedsMembership");
    else if (unavailable) failureMessage = td("threadMissing");
    else if (needsSignIn) failureMessage = td("replySessionExpired");
    const collapsed = !focused && !content && !pending && !showError;
    if (!user) {
      return (
        <Button
          variant="outline"
          className="min-h-11 shadow-none"
          onClick={() => promptAuth(t("loginToReply"))}
        >
          {t("loginToReply")}
          <ArrowUpRight aria-hidden="true" />
        </Button>
      );
    }

    return (
      <form
        aria-label={td("writeReply")}
        aria-busy={pending}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setFocused(false);
        }}
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit)
            replyMutation.mutate({ threadId, content: content.trim() });
        }}
        className="flex min-w-0 gap-3"
      >
        <div className="hidden pt-0.5 sm:block">
          <DiscussionAvatar name={user.name} />
        </div>
        <div className="min-w-0 flex-1">
          <DiscussionEditor
            textareaRef={textareaRef}
            aria-label={td("writeReply")}
            placeholder={td("writeReply")}
            value={content}
            maxLength={10000}
            rows={collapsed ? 1 : 2}
            collapsed={collapsed}
            required
            readOnly={pending}
            onUpdate={(text) => {
              setContent(text);
              if (draftKey)
                writePostDraft(draftKey, text ? { text, base: "" } : null);
            }}
            actions={
              blocked ? undefined : (
                <Button
                  type="submit"
                  variant="ink"
                  className="min-h-11 motion-reduce:transition-none sm:min-h-9"
                  disabled={!canSubmit}
                >
                  {pending
                    ? t("replying")
                    : showError
                      ? td("retryReply")
                      : t("reply")}
                </Button>
              )
            }
          />
          {showError && (
            <div className="mt-2">
              <p
                role="alert"
                className="text-destructive flex items-center gap-2 text-sm wrap-anywhere"
              >
                <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                {failureMessage}
              </p>
              {needsRules && (
                <Button
                  type="button"
                  variant="ghost"
                  className="-ms-3 min-h-11"
                  onClick={() => openRulesModal(communitySlug)}
                >
                  {td("rules")}
                </Button>
              )}
              {needsSignIn && (
                <Button
                  type="button"
                  variant="ghost"
                  className="-ms-3 min-h-11"
                  onClick={() => promptAuth(t("loginToReply"))}
                >
                  {t("loginToReply")}
                </Button>
              )}
            </div>
          )}
        </div>
      </form>
    );
  }

  if (isLocked) {
    return (
      <p className="border-border bg-muted text-muted-foreground mt-6 rounded-lg border px-4 py-3 font-mono text-xs">
        {t("threadLocked")}
      </p>
    );
  }

  if (!session?.user) {
    return (
      <p className="text-muted-foreground mt-6 font-mono text-xs">
        <button
          type="button"
          onClick={() => promptAuth("Sign in to reply")}
          className="hover:text-foreground underline transition-colors"
        >
          {t("loginToReply")}
        </button>
      </p>
    );
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!content.trim()) return;
        replyMutation.mutate({ threadId, content: content.trim() });
      }}
      className="border-border bg-card sticky bottom-0 border-t p-4 sm:static sm:mt-6 sm:space-y-3 sm:border-0 sm:bg-transparent sm:p-0"
    >
      <div>
        <MarkdownToolbar
          textareaRef={textareaRef}
          onUpdate={(v) => setContent(v)}
        />
        <textarea
          ref={textareaRef}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={t("replyPlaceholder")}
          maxLength={10000}
          rows={3}
          required
          className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-ring focus:ring-ring w-full resize-none rounded-b-md border px-3 py-2 text-sm focus:ring-1 focus:outline-none"
        />
      </div>
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={replyMutation.isPending || !content.trim()}
          className="bg-foreground text-background hover:bg-foreground/90 rounded-md px-4 py-1.5 font-mono text-xs font-semibold tracking-widest uppercase transition-colors disabled:opacity-50"
        >
          {replyMutation.isPending ? t("replying") : t("reply")}
        </button>
      </div>
    </form>
  );
}
