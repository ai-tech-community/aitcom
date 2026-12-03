import { isNotNull } from "drizzle-orm";
import type { db as Database } from "@/server/db";
import { messageAttachments } from "@/server/db/schema";
import { chunkedRemoval } from "@/server/media/chunked-removal";
import type { ObjectStorageSource } from "@/server/media/object-storage";

/** Unsent uploads expire after a day. Wait a week before reclaiming their files. */
export async function sweepUnusedMessageFiles(
  db: typeof Database,
  getStorage: ObjectStorageSource,
) {
  const cutoff = Date.now() - 7 * 86400000;
  const rows = await db
    .select({ key: messageAttachments.objectKey })
    .from(messageAttachments)
    .where(isNotNull(messageAttachments.objectKey));
  const referenced = new Set(rows.map((row) => row.key));
  const storage = getStorage();
  const removal = chunkedRemoval(storage, (keys, error) =>
    console.error("[unused-message-files] removal failed", { keys, error }),
  );
  for await (const file of storage.list("private/messages/")) {
    if (
      file.lastModified.getTime() < cutoff &&
      /^private\/messages\/[^/]+\/[^/]+\/[\da-f-]{36}$/.test(file.key) &&
      !referenced.has(file.key)
    )
      await removal.add(file.key);
  }
  return removal.finish();
}
