// src/server/communities/video-uploads-cleanup.ts
import { ABANDONED_UPLOAD_HOURS, videoObjectKeys } from "@/lib/video-rules";
import type {
  VideoStorage,
  VideoStorageSource,
} from "@/server/media/video-storage";
import type { getPayloadClient } from "@/server/payload";

type Payload = Awaited<ReturnType<typeof getPayloadClient>>;

/** Grants handled per run; the oldest go first, the rest wait a day. */
const CLEANUP_PAGE_SIZE = 200;

/**
 * Daily sweep for upload grants nobody finished within ABANDONED_UPLOAD_HOURS.
 *
 * A grant can be stale even though its post already exists: finishVideoPost
 * creates the feed-posts row first and only then marks the grant finished, so
 * a crash between those two writes leaves an unfinished grant whose files a
 * post already owns. Deleting those files would break a live post, so each
 * stale grant is checked against feed-posts by its video key first. When a
 * post owns the key, the files are left alone and the grant is just marked
 * finished (not counted as removed). Otherwise the files and the grant are
 * both deleted.
 *
 * One grant's storage failure must not abort the run: it's caught, logged,
 * and the grant is left for tomorrow's run to retry.
 *
 * Storage is reached only when a grant's files really need removing, so a
 * deployment without S3 (and so without video uploads) runs this cleanly.
 */
export async function cleanupAbandonedUploads(deps: {
  payload: Payload;
  storage: VideoStorageSource;
  now?: () => Date;
  warn?: (message: string, detail: unknown) => void;
}): Promise<{ removed: number; failed: number }> {
  const now = deps.now?.() ?? new Date();
  const cutoff = new Date(
    now.getTime() - ABANDONED_UPLOAD_HOURS * 60 * 60 * 1000,
  );
  const { docs } = await deps.payload.find({
    collection: "video-uploads",
    where: {
      and: [
        { finishedAt: { exists: false } },
        { createdAt: { less_than: cutoff.toISOString() } },
      ],
    },
    sort: "createdAt",
    limit: CLEANUP_PAGE_SIZE,
    depth: 0,
  });
  if (docs.length >= CLEANUP_PAGE_SIZE) {
    (deps.warn ?? console.warn)(
      "[video-uploads-cleanup] page full; more abandoned uploads may remain",
      { pageSize: CLEANUP_PAGE_SIZE },
    );
  }
  let storage: VideoStorage | null = null;

  let removed = 0;
  let failed = 0;

  for (const grant of docs) {
    try {
      const keys = videoObjectKeys({
        visibility: grant.visibility,
        communityId: grant.communityId,
        uploadId: grant.uploadId,
      });
      const { totalDocs: postExists } = await deps.payload.count({
        collection: grant.commentPostId ? "feed-comments" : "feed-posts",
        where: { "video.key": { equals: keys.video } },
      });
      if (postExists > 0) {
        // A post already owns these files; just close out the grant.
        await deps.payload.update({
          collection: "video-uploads",
          id: grant.id,
          data: { finishedAt: now.toISOString() },
        });
        continue;
      }
      storage ??= deps.storage();
      await storage.remove([keys.video, keys.thumbnail]);
      await deps.payload.delete({ collection: "video-uploads", id: grant.id });
      removed++;
    } catch (error) {
      failed++;
      console.error("[video-uploads-cleanup] failed", {
        uploadId: grant.uploadId,
        error,
      });
    }
  }

  return { removed, failed };
}
