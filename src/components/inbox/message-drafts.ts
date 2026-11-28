import { z } from "zod";
import type { PickedGif } from "@/components/composer/gif-picker-button";
import { readDraftRecord, writeDraftRecord } from "@/lib/draft-storage";

const rendition = z.object({
  mp4Url: z.string(),
  stillUrl: z.string(),
  width: z.number(),
  height: z.number(),
});

const draftSchema = z.object({
  content: z.string(),
  gif: rendition
    .extend({ giphyId: z.string(), title: z.string(), preview: rendition })
    .nullable()
    .catch(null),
});

type Draft = { content: string; gif: PickedGif | null };

export function messageDraftKey(userId: string, conversationId: string) {
  return `aitcom:message-draft:${JSON.stringify([userId, conversationId])}`;
}

export function readMessageDraft(key: string): Draft | null {
  const result = draftSchema.safeParse(readDraftRecord(key));
  return result.success ? result.data : null;
}

export function updateMessageDraft(
  key: string,
  update: Partial<Draft> | ((current: Draft) => Draft),
) {
  const current = readMessageDraft(key) ?? { content: "", gif: null };
  const draft =
    typeof update === "function" ? update(current) : { ...current, ...update };
  writeDraftRecord(key, draft.content || draft.gif ? draft : null);
}
