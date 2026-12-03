"use client";

import { MessagePoll } from "./message-poll";
import { FormattedPostText } from "@/components/communities/feed/formatted-post-text";
import { readMentions } from "@/lib/post-mentions";
import { formatBytes } from "@/lib/classroom/material-rules";
import { Download } from "lucide-react";
import { MessageResponse } from "@/components/ai-elements/message";
import { LinkifiedText } from "@/components/communities/feed/linkified-text";
import { GifPlayer } from "@/components/media/gif-player";
import { isChatUiEnabled } from "@/lib/chat/flags";
import type { MessageAttachmentView } from "@/server/inbox/message-attachments";
import type { RouterOutputs } from "@/trpc/react";
import { UiMessage } from "./ui-message";

type ConversationMessage =
  RouterOutputs["inbox"]["getMessages"]["messages"][number];

type MessageBodyProps = {
  message: ConversationMessage;
  /** The viewer sent this message: their words show as typed. */
  isUser: boolean;
  conversationId: string;
};

/**
 * What a message says and carries, the same in every conversation view:
 * the words first (the viewer's own as text with web links, an app's UI resource as
 * its app, anyone else's as rendered markdown), then each attachment in
 * send order. A message with no words shows no empty text line.
 */
export function MessageBody({
  message,
  isUser,
  conversationId,
}: MessageBodyProps) {
  return (
    <>
      <MessageWords
        message={message}
        isUser={isUser}
        conversationId={conversationId}
      />
      {message.attachments.map((attachment) => (
        <MessageAttachment
          conversationId={conversationId}
          key={attachment.id}
          attachment={attachment}
        />
      ))}
    </>
  );
}

/** One attachment, shown the way its kind is shown. */
function MessageAttachment({
  attachment,
  conversationId,
}: {
  attachment: MessageAttachmentView;
  conversationId: string;
}) {
  const href =
    "/api/inbox/files/" +
    encodeURIComponent(conversationId) +
    "/" +
    encodeURIComponent(attachment.id);
  switch (attachment.kind) {
    case "poll":
      return <MessagePoll conversationId={conversationId} poll={attachment} />;
    case "photo":
      return (
        <a href={href} target="_blank" rel="noreferrer">
          {/* The private endpoint authorizes the viewer on each request. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            loading="lazy"
            src={href}
            alt={attachment.title}
            className="max-h-72 max-w-full rounded-lg object-contain"
          />
        </a>
      );
    case "video":
      return (
        <video
          controls
          playsInline
          preload="metadata"
          aria-label={attachment.title}
          src={href}
          className="max-h-80 max-w-full rounded-lg"
        />
      );
    case "file":
      return (
        <a
          href={href}
          download={attachment.title}
          className="inline-flex max-w-full items-center gap-2 rounded border px-3 py-2"
        >
          <Download aria-hidden className="size-4 shrink-0" />
          <span className="break-all">{attachment.title}</span>
          <small className="whitespace-nowrap">
            {formatBytes(attachment.bytes)}
          </small>
        </a>
      );
    case "gif":
      return <GifPlayer gif={attachment} size="message" />;
  }
}

function MessageWords({ message, isUser, conversationId }: MessageBodyProps) {
  if (!isUser && message.uiResource && isChatUiEnabled()) {
    return (
      <UiMessage
        conversationId={conversationId}
        resource={message.uiResource}
        trust={message.uiProducerTrust ?? "member"}
      />
    );
  }
  if (!message.content.trim()) return null;
  if (message.metadata?.richText === true && message.senderType === "human")
    return (
      <FormattedPostText
        text={message.content}
        mentions={readMentions(message.metadata.mentions)}
      />
    );
  if (isUser) {
    return (
      <p>
        <LinkifiedText text={message.content} />
      </p>
    );
  }
  return <MessageResponse>{message.content}</MessageResponse>;
}
