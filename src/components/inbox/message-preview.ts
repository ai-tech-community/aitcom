import { plainPostText } from "@/lib/post-format";
import type { MessageAttachmentView } from "@/server/inbox/message-attachments";

/** What a conversation list knows about a conversation's last message. */
export type LastMessagePreview = {
  content: string;
  attachmentKind: MessageAttachmentView["kind"] | null;
  attachmentTitle?: string;
};

/**
 * The line a conversation list shows for the last message: its words when
 * it has any (without formatting marks; a labelled link shows its label), else what it carries (a GIF-only message reads "GIF"), else
 * nothing.
 */
export function messagePreview(
  last: LastMessagePreview | null | undefined,
  gifLabel: string,
): string | null {
  if (!last) return null;
  // Formatting marks and `[label](address)` read as plain words in a list.
  if (last.content.trim()) return plainPostText(last.content);
  if (last.attachmentKind === "gif") return gifLabel;
  return last.attachmentTitle ?? null;
}
