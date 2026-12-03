import type { db as Database } from "@/server/db";
import { messageAttachments, messages } from "@/server/db/schema";
import { resolveProducerTrust } from "@/lib/chat/trust";
import type { UiResource } from "@/lib/chat/types";
import type { StoredGif } from "@/server/giphy/gif-lookup";
import {
  attachmentViews,
  type MessageAttachmentView,
} from "@/server/inbox/message-attachments";

import {
  messageFileKey,
  messageFileType,
  MESSAGE_FILE_BYTES,
} from "@/lib/message-files";
import { getObjectStorage } from "@/server/media/object-storage";
import { TRPCError } from "@trpc/server";
import type { PollChoice } from "@/lib/poll-rules";
type Db = typeof Database;

export type MemberMessageInput = {
  conversationId: string;
  senderId: string;
  content: string;
  uiResource?: UiResource;
  /** A GIF already looked up from GIPHY by id; never one the client sent. */
  gif: StoredGif | null;
  mentions?: { userId: string; name: string }[];
  files?: { id: string; name: string }[];
  poll?: PollChoice;
};

export type MemberMessage = typeof messages.$inferSelect & {
  attachments: MessageAttachmentView[];
};

/**
 * Stores a message a member sent, with what it carries, in one
 * transaction: a reader never sees the message without its attachments.
 */
export async function insertMemberMessage(
  db: Db,
  input: MemberMessageInput,
): Promise<MemberMessage> {
  const uploads = await Promise.all(
    (input.files ?? []).map(async ({ id, name }, position) => {
      const file = messageFileType(name);
      const objectKey = messageFileKey(
        input.conversationId,
        input.senderId,
        id,
      );
      const stored = await getObjectStorage().inspect(objectKey);
      if (
        !file ||
        !stored?.lastModified ||
        Date.now() - stored.lastModified.getTime() > 86400000 ||
        stored.contentType !== file.mime ||
        stored.bytes <= 0 ||
        stored.bytes > MESSAGE_FILE_BYTES
      )
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invalid message attachment.",
        });
      return {
        id,
        objectKey,
        bytes: stored.bytes,
        position,
        title: name,
        kind: file.kind,
      };
    }),
  );
  return db.transaction(async (tx) => {
    const [message] = await tx
      .insert(messages)
      .values({
        conversationId: input.conversationId,
        senderId: input.senderId,
        senderType: "human",
        content: input.content,
        metadata: { richText: true, mentions: input.mentions ?? [] },
        uiResource: input.uiResource,
        uiProducerTrust: input.uiResource
          ? resolveProducerTrust({ kind: "member" })
          : undefined,
      })
      .returning();

    const rows: (typeof messageAttachments.$inferInsert)[] = uploads.map(
      (upload) => ({ ...upload, messageId: message!.id }),
    );
    if (input.gif)
      rows.push({
        messageId: message!.id,
        kind: "gif",
        position: 0,
        ...input.gif,
      });
    if (input.poll?.days)
      rows.push({
        messageId: message!.id,
        kind: "poll",
        options: input.poll.options.map((label) => label.trim()),
        closesAt: new Date(Date.now() + input.poll.days * 86400000),
      });
    const attachmentRows = rows.length
      ? await tx.insert(messageAttachments).values(rows).returning()
      : [];

    return { ...message!, attachments: attachmentViews(attachmentRows) };
  });
}
