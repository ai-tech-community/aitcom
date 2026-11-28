"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { ArrowUpIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { TRPCClientError } from "@trpc/client";
import { toast } from "sonner";

import {
  PromptInput,
  PromptInputFooter,
  PromptInputHeader,
  PromptInputSubmit,
  PromptInputTextarea,
  PromptInputTools,
} from "@/components/ai-elements/prompt-input";
import { EmojiPickerButton } from "@/components/composer/emoji-picker-button";
import {
  GifPickerButton,
  type PickedGif,
} from "@/components/composer/gif-picker-button";
import { MediaPreview } from "@/components/composer/media-preview";
import { applyEdit, insertAtCaret } from "@/components/composer/text-edit";
import { TooltipProvider } from "@/components/ui/tooltip";
import { MESSAGE_MAX_LENGTH } from "@/lib/message-rules";
import type { AppRouter } from "@/server/api/root";

import { useInboxConnectionStatus } from "./use-inbox-stream";
import {
  messageDraftKey,
  readMessageDraft,
  updateMessageDraft,
} from "./message-drafts";
import { useSendMessage } from "./use-send-message";

/** The member-facing words for a failed send. */
function sendFailure(
  error: unknown,
  withGif: boolean,
): "gifGone" | "gifUnavailable" | "sendFailed" {
  const code =
    error instanceof TRPCClientError
      ? (error as TRPCClientError<AppRouter>).data?.code
      : undefined;
  if (code === "BAD_REQUEST" && withGif) return "gifGone";
  if (code === "PRECONDITION_FAILED") return "gifUnavailable";
  return "sendFailed";
}

/**
 * The one message composer every conversation view renders (floating chat
 * window, /messages, mobile inbox, community rooms): a text field, a
 * toolbar of extras on the left (emoji, and a GIF in conversations with
 * people) and the send button on the right. Enter sends, Shift+Enter makes
 * a new line. The field is uncontrolled; PromptInput empties it on send,
 * and a failed send puts the text back. A picked GIF shows above the field
 * until the message carrying it is sent.
 */
export function MessageComposer({
  conversationId,
  draftUserId,
  placeholder,
  kind,
  redesigned = false,
}: {
  conversationId: string;
  draftUserId?: string;
  placeholder: string;
  /** An agent conversation takes words only. */
  kind: "agent" | "person";
  redesigned?: boolean;
}) {
  const t = useTranslations("inbox");
  const tComposer = useTranslations("composer");
  const tMedia = useTranslations("media");
  const { send, isPending } = useSendMessage(conversationId);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gifButtonRef = useRef<HTMLButtonElement>(null);
  const [gif, setGif] = useState<PickedGif | null>(null);
  const [hasText, setHasText] = useState(false);
  const draftKey =
    redesigned && draftUserId
      ? messageDraftKey(draftUserId, conversationId)
      : null;
  useLayoutEffect(() => {
    if (!draftKey) return;
    const draft = readMessageDraft(draftKey);
    if (!textareaRef.current) return;
    textareaRef.current.value = draft?.content ?? "";
    setHasText(Boolean(draft?.content.trim()));
    setGif(draft?.gif ?? null);
  }, [draftKey]);

  // The peer may still be loading. An agent conversation can only send text.
  const pickedGif = redesigned && kind === "agent" ? null : gif;
  const offline = useInboxConnectionStatus() === "offline";
  const sendDisabled =
    isPending || (redesigned && (offline || (!hasText && !pickedGif)));

  const saveText = useCallback(
    (content: string) => {
      if (redesigned) setHasText(Boolean(content.trim()));
      if (draftKey) updateMessageDraft(draftKey, { content });
    },
    [draftKey, redesigned],
  );

  const pickGif = useCallback(
    (next: PickedGif | null) => {
      setGif(next);
      if (draftKey) updateMessageDraft(draftKey, { gif: next });
    },
    [draftKey],
  );

  const restoreText = useCallback(
    (text: string) => {
      const field = textareaRef.current;
      if (!text.trim()) return;
      const saved = draftKey ? readMessageDraft(draftKey) : null;
      const typed = saved?.content ?? field?.value;
      const value = typed ? `${text}\n${typed}` : text;
      if (field) {
        applyEdit(
          field,
          { value, start: value.length, end: value.length },
          (next) => {
            field.value = next;
          },
        );
      }
      saveText(value);
    },
    [draftKey, saveText],
  );

  const handleSubmit = useCallback(
    async ({ text }: { text: string }) => {
      const sent = pickedGif;
      if (draftKey) {
        // Transfer just what was submitted out of the store. Edits made after
        // the form reset, including edits in a reopened window, must survive.
        updateMessageDraft(draftKey, (current) => ({
          content: current.content === text ? "" : current.content,
          gif: current.gif?.giphyId === sent?.giphyId ? null : current.gif,
        }));
      }
      const restoreDraft = () => {
        restoreText(text);
        if (draftKey && sent) {
          updateMessageDraft(draftKey, (current) => ({
            ...current,
            gif: current.gif ?? sent,
          }));
        }
        setGif((current) => current ?? sent);
      };
      if (redesigned && !navigator.onLine) {
        restoreDraft();
        throw new Error("Offline");
      }
      if (redesigned) setHasText(Boolean(textareaRef.current?.value.trim()));
      try {
        await send({ content: text, gif: sent });
        // A GIF picked while this one was sending stays for the next one.
        setGif((current) => (current === sent ? null : current));
      } catch (error) {
        // PromptInput emptied the field before sending. Give the text back,
        // in front of anything the member has typed since, as one undoable
        // edit with the caret at the end. A GIF-only message had none.
        restoreDraft();
        const failure = sendFailure(error, sent !== null);
        toast.error(failure === "sendFailed" ? t(failure) : tComposer(failure));
        // PromptInput keeps everything else as it was on a failed send.
        throw error;
      }
    },
    [draftKey, pickedGif, redesigned, restoreText, send, t, tComposer],
  );

  const insertEmoji = useCallback(
    (emoji: string) => {
      const field = textareaRef.current;
      insertAtCaret(field, emoji, (value) => {
        if (field) field.value = value;
      });
      if (field) saveText(field.value);
    },
    [saveText],
  );

  const removeGif = useCallback(() => {
    pickGif(null);
    // The preview and its button go: keep keyboard focus in the toolbar.
    gifButtonRef.current?.focus();
  }, [pickGif]);

  return (
    <TooltipProvider delayDuration={300}>
      <PromptInput
        className={
          redesigned && offline ? "[--ring:var(--muted-foreground)]" : undefined
        }
        onSubmit={handleSubmit}
        onSubmitCapture={
          redesigned
            ? (event) => {
                if (sendDisabled || !navigator.onLine) {
                  event.preventDefault();
                  event.stopPropagation();
                }
              }
            : undefined
        }
      >
        {pickedGif ? (
          <PromptInputHeader>
            <MediaPreview
              src={pickedGif.preview.stillUrl}
              alt={pickedGif.title}
              badge={tMedia("gifBadge")}
              removeLabel={tComposer("removeGif")}
              onRemove={removeGif}
              size="compact"
            />
          </PromptInputHeader>
        ) : null}
        <PromptInputTextarea
          ref={textareaRef}
          aria-label={t("messageLabel")}
          maxLength={MESSAGE_MAX_LENGTH}
          placeholder={placeholder}
          onChange={
            redesigned
              ? (event) => saveText(event.currentTarget.value)
              : undefined
          }
          dir={redesigned ? "auto" : undefined}
          className={
            redesigned ? "max-h-28 min-h-11 text-sm" : "min-h-10 text-sm"
          }
        />
        <PromptInputFooter data-chat-toolbar="">
          <PromptInputTools>
            <EmojiPickerButton onPick={insertEmoji} />
            {kind === "person" ? (
              <GifPickerButton
                ref={gifButtonRef}
                onPick={pickGif}
                labelClassName={redesigned ? "font-sans text-xs" : undefined}
              />
            ) : null}
          </PromptInputTools>
          <PromptInputSubmit
            data-chat-send=""
            variant={redesigned ? "ink" : undefined}
            className={
              redesigned
                ? "disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
                : undefined
            }
            aria-label={t("send")}
            disabled={sendDisabled}
          >
            {redesigned ? (
              <ArrowUpIcon aria-hidden className="size-4" />
            ) : undefined}
          </PromptInputSubmit>
        </PromptInputFooter>
      </PromptInput>
    </TooltipProvider>
  );
}
