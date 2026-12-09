"use client";

import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import { FormatButtons } from "@/components/communities/feed/editor/format-buttons";
import {
  PollBuilder,
  emptyPoll,
} from "@/components/communities/feed/editor/poll-builder";
import {
  ToolbarButton,
  ToolbarSeparator,
} from "@/components/composer/toolbar-button";
import { pollProblem, type PollChoice } from "@/lib/poll-rules";
import {
  MESSAGE_FILE_ACCEPT,
  MESSAGE_FILE_BYTES,
  MESSAGE_FILE_COUNT,
  messageFileType,
} from "@/lib/message-files";
import { mentionsIn, type PostMention } from "@/lib/post-mentions";
import { pasteLink, toggleWrap, type TextEdit } from "@/lib/post-format";
import { PickedFilePreview } from "./picked-file-preview";
import { InboxMentionMenu } from "./mention-menu";
import {
  ArrowUpIcon,
  Paperclip,
  Film,
  ImagePlus,
  ChartBar,
  AtSign,
  Type,
  X,
} from "lucide-react";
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
type MessageComposerProps = {
  conversationId: string;
  draftUserId?: string;
  placeholder: string;
  /** An agent conversation takes words only. */
  kind: "agent" | "person";
  redesigned?: boolean;
};

export function MessageComposer(props: MessageComposerProps) {
  return (
    <ConversationComposer
      key={JSON.stringify([props.conversationId, props.draftUserId])}
      {...props}
    />
  );
}
function ConversationComposer({
  conversationId,
  draftUserId,
  placeholder,
  kind,
  redesigned = false,
}: MessageComposerProps) {
  const t = useTranslations("inbox");
  const te = useTranslations("communities.feed.editor");
  const tf = useTranslations("communities.feed");
  const tv = useTranslations("communities.video");
  const [files, setFiles] = useState<File[]>([]);
  const [poll, setPoll] = useState<PollChoice | null>(null);
  const [mentioned, setMentioned] = useState<PostMention[]>([]);
  const [mentionOpen, setMentionOpen] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const tComposer = useTranslations("composer");
  const tMedia = useTranslations("media");
  const { send, isPending } = useSendMessage(conversationId);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const gifButtonRef = useRef<HTMLButtonElement>(null);
  const [gif, setGif] = useState<PickedGif | null>(null);
  const [hasText, setHasText] = useState(false);
  // The redesigned composer keeps formatting one click away, not always on.
  const [formatOpen, setFormatOpen] = useState(false);
  const formatBarId = useId();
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
  const human = kind === "person";
  const pollInvalid =
    human && !!poll && (!hasText || !!pollProblem(poll.options));
  const sendDisabled =
    isPending ||
    pollInvalid ||
    (redesigned &&
      (offline || (!hasText && !pickedGif && !(human && files.length))));

  const saveText = useCallback(
    (content: string) => {
      setHasText(Boolean(content.trim()));
      if (draftKey) updateMessageDraft(draftKey, { content });
    },
    [draftKey],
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
        const ids = mentionsIn(text, mentioned).map((m) => m.userId);
        await send({
          content: text,
          gif: sent,
          ...(human && files.length ? { files } : {}),
          ...(human && poll ? { poll } : {}),
          ...(human && ids.length ? { mentions: ids } : {}),
        });
        setFiles((current) => current.filter((file) => !files.includes(file)));
        setPoll((current) => (current === poll ? null : current));
        setMentioned((current) =>
          current.filter((member) => !mentioned.includes(member)),
        );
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
    [
      draftKey,
      pickedGif,
      redesigned,
      restoreText,
      send,
      t,
      tComposer,
      files,
      poll,
      human,
      mentioned,
    ],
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

  const addFiles = (incoming: File[]) => {
    if (!incoming.length || !human || isPending) return;
    if (
      files.length + incoming.length > MESSAGE_FILE_COUNT ||
      incoming.some(
        (f) =>
          !messageFileType(f.name) ||
          f.size <= 0 ||
          f.size > MESSAGE_FILE_BYTES,
      )
    ) {
      toast.error(t("fileLimits"));
      return;
    }
    setFiles([...files, ...incoming]);
  };
  const pickFiles = (accept: string) => {
    if (picker.current) {
      picker.current.accept = accept;
      picker.current.click();
    }
  };
  const uploadDisabled =
    isPending || !!poll || !!pickedGif || files.length >= MESSAGE_FILE_COUNT;
  const format = (edit: (v: string, s: number, e: number) => TextEdit) => {
    const field = textareaRef.current;
    if (!field) return;
    const next = edit(field.value, field.selectionStart, field.selectionEnd);
    if (next.value.length > MESSAGE_MAX_LENGTH) return;
    applyEdit(field, next, (value) => {
      field.value = value;
    });
    saveText(field.value);
  };
  return (
    <TooltipProvider delayDuration={300}>
      <PromptInput
        className={
          redesigned && offline ? "[--ring:var(--muted-foreground)]" : undefined
        }
        onDropCapture={(event) => {
          if (event.dataTransfer.files.length) {
            event.preventDefault();
            event.stopPropagation();
            if (!poll && !pickedGif)
              addFiles(Array.from(event.dataTransfer.files));
          }
        }}
        onPasteCapture={(event) => {
          if (
            event.clipboardData.files.length &&
            !event.clipboardData.getData("text/plain")
          ) {
            event.preventDefault();
            event.stopPropagation();
            if (!poll && !pickedGif)
              addFiles(Array.from(event.clipboardData.files));
          }
        }}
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
        {human && files.length > 0 && (
          <div className="flex flex-wrap gap-2 px-3 pt-2">
            {files.map((file, i) => (
              <div
                className="flex min-w-0 items-center gap-1 rounded border px-2 text-sm"
                key={i}
              >
                <PickedFilePreview file={file} />
                <span className="truncate">{file.name}</span>
                <button
                  type="button"
                  disabled={isPending}
                  aria-label={t("removeFile", { name: file.name })}
                  onClick={() =>
                    setFiles(files.filter((_, index) => index !== i))
                  }
                >
                  <X className="size-4" />
                </button>
              </div>
            ))}
          </div>
        )}
        {human && poll && (
          <div className="px-3 pt-2">
            <PollBuilder
              value={poll}
              onChange={setPoll}
              onRemove={() => setPoll(null)}
              disabled={isPending}
            />
          </div>
        )}
        {human && mentionOpen && (
          <InboxMentionMenu
            conversationId={conversationId}
            onClose={() => setMentionOpen(false)}
            onPick={(member) => {
              insertEmoji("@" + member.name + " ");
              setMentioned((prev) => [...prev, member]);
              setMentionOpen(false);
            }}
          />
        )}
        <PromptInputTextarea
          ref={textareaRef}
          aria-label={t("messageLabel")}
          maxLength={MESSAGE_MAX_LENGTH}
          placeholder={placeholder}
          onChange={(event) => saveText(event.currentTarget.value)}
          onPaste={(event) => {
            const field = event.currentTarget;
            const link = pasteLink(
              field.value,
              field.selectionStart,
              field.selectionEnd,
              event.clipboardData.getData("text/plain"),
            );
            // Too long to fit as a link: the browser pastes as usual.
            if (!link || link.value.length > MESSAGE_MAX_LENGTH) return;
            event.preventDefault();
            format(() => link);
          }}
          onKeyDown={(event) => {
            if (!human || !(event.ctrlKey || event.metaKey)) return;
            const key = event.key.toLowerCase();
            if (key === "b" || key === "i") {
              event.preventDefault();
              format((v, s, e) =>
                toggleWrap(v, s, e, key === "b" ? "**" : "_"),
              );
            }
          }}
          dir={redesigned ? "auto" : undefined}
          className={
            redesigned ? "max-h-28 min-h-11 text-sm" : "min-h-10 text-sm"
          }
        />
        {redesigned && human && formatOpen ? (
          <div
            id={formatBarId}
            data-chat-format-bar=""
            className="flex w-full flex-wrap items-center justify-start gap-1 px-2"
          >
            <FormatButtons text={{ format }} separated={false} />
          </div>
        ) : null}
        <PromptInputFooter data-chat-toolbar="">
          <PromptInputTools className="min-w-0 flex-wrap">
            {human && (
              <>
                <input
                  ref={picker}
                  type="file"
                  multiple
                  hidden
                  onChange={(event) => {
                    addFiles(Array.from(event.target.files ?? []));
                    event.target.value = "";
                  }}
                />
                <ToolbarButton
                  label={t(redesigned ? "attachAnything" : "attachFiles")}
                  icon={<Paperclip />}
                  disabled={uploadDisabled}
                  onClick={() => pickFiles(MESSAGE_FILE_ACCEPT)}
                />
                {/* The redesigned composer takes pictures and videos through
                    the one attach button: its picker accepts every type. */}
                {!redesigned ? (
                  <>
                    <ToolbarButton
                      label={tf("addImage")}
                      icon={<ImagePlus />}
                      disabled={uploadDisabled}
                      onClick={() =>
                        pickFiles("image/jpeg,image/png,image/webp,image/gif")
                      }
                    />
                    <ToolbarButton
                      label={tv("add")}
                      icon={<Film />}
                      disabled={uploadDisabled}
                      onClick={() => pickFiles(".mp4,.webm,.mov")}
                    />
                  </>
                ) : null}
                <ToolbarButton
                  label={te("addPoll")}
                  icon={<ChartBar />}
                  disabled={
                    isPending || !!poll || !!pickedGif || !!files.length
                  }
                  onClick={() => setPoll(emptyPoll())}
                />
                <ToolbarButton
                  label={t("mentionMember")}
                  icon={<AtSign />}
                  onClick={() => setMentionOpen(!mentionOpen)}
                />
              </>
            )}
            <EmojiPickerButton onPick={insertEmoji} />
            {kind === "person" ? (
              <GifPickerButton
                disabled={isPending || !!poll || !!files.length}
                ref={gifButtonRef}
                onPick={pickGif}
                labelClassName={redesigned ? "font-sans text-xs" : undefined}
              />
            ) : null}
            {human && redesigned ? (
              <>
                <ToolbarSeparator />
                <ToolbarButton
                  label={te("formatting")}
                  icon={<Type />}
                  aria-pressed={formatOpen}
                  aria-controls={formatOpen ? formatBarId : undefined}
                  className="text-muted-foreground hover:text-foreground aria-pressed:bg-secondary aria-pressed:text-foreground"
                  onClick={() => setFormatOpen((open) => !open)}
                />
              </>
            ) : human ? (
              <FormatButtons text={{ format }} />
            ) : null}
          </PromptInputTools>
          <PromptInputSubmit
            aria-busy={isPending}
            status={isPending ? "submitted" : undefined}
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
            {redesigned && !isPending ? (
              <ArrowUpIcon aria-hidden className="size-4" />
            ) : undefined}
          </PromptInputSubmit>
        </PromptInputFooter>
      </PromptInput>
    </TooltipProvider>
  );
}
