// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

const m = vi.hoisted(() => ({
  messageFiles: vi.fn(),
  videos: vi.fn(),
  materials: vi.fn(),
  unused: vi.fn(),
  images: vi.fn(),
  photos: vi.fn(),
  gallery: vi.fn(),
  unusedGallery: vi.fn(),
  ownsStorage: vi.fn(),
  getVideoStorage: vi.fn(),
  getObjectStorage: vi.fn(),
  payload: { name: "payload" },
  db: { name: "db" },
}));

vi.mock("@/server/communities/video-uploads-cleanup", () => ({
  cleanupAbandonedUploads: m.videos,
}));
vi.mock("@/server/inbox/unused-message-files", () => ({
  sweepUnusedMessageFiles: m.messageFiles,
}));
vi.mock("@/server/media/storage-ownership", () => ({
  ownsStorageContents: m.ownsStorage,
}));
vi.mock("@/server/communities/unused-feed-images-sweep", () => ({
  sweepUnusedFeedImages: m.images,
}));
vi.mock("@/server/members/unused-profile-photos-sweep", () => ({
  sweepUnusedProfilePhotos: m.photos,
}));
vi.mock("@/server/communities/unused-video-files-sweep", () => ({
  sweepUnusedVideoFiles: m.unused,
}));
vi.mock("@/server/classroom/material-uploads-cleanup", () => ({
  cleanupAbandonedMaterialUploads: m.materials,
}));
vi.mock("@/server/gallery/cleanup", () => ({
  cleanupAbandonedGalleryUploads: m.gallery,
}));
vi.mock("@/server/gallery/unused-files-sweep", () => ({
  sweepUnusedGalleryFiles: m.unusedGallery,
}));
vi.mock("@/server/media/video-storage", () => ({
  getVideoStorage: m.getVideoStorage,
}));
vi.mock("@/server/media/object-storage", () => ({
  getObjectStorage: m.getObjectStorage,
}));
vi.mock("@/server/db", () => ({ db: m.db }));
vi.mock("@/server/payload", () => ({
  getPayloadClient: async () => m.payload,
}));

import { GET } from "./route";

const CRON_URL = "https://app.test/api/cron/video-uploads-cleanup";
const authorized = () =>
  new Request(CRON_URL, { headers: { authorization: "Bearer cron-secret" } });

beforeEach(() => {
  vi.clearAllMocks();
  process.env.CRON_SECRET = "cron-secret";
  m.videos.mockResolvedValue({ removed: 1, failed: 0 });
  m.materials.mockResolvedValue({ removed: 2, failed: 1 });
  m.unused.mockResolvedValue({ scanned: 9, removed: 3, failed: 0 });
  m.images.mockResolvedValue({ removed: 4, failed: 0 });
  m.photos.mockResolvedValue({ removed: 6, failed: 0 });
  m.gallery.mockResolvedValue({
    removed: 5,
    failed: 0,
    batchesClosed: 2,
    batchesDeleted: 1,
  });
  m.unusedGallery.mockResolvedValue({ scanned: 7, removed: 1, failed: 0 });
  m.messageFiles.mockResolvedValue({ removed: 2, failed: 0 });
  m.ownsStorage.mockReturnValue(true);
});

describe("video-uploads-cleanup cron", () => {
  it("refuses a caller without the cron secret", async () => {
    const res = await GET(new Request(CRON_URL));
    expect(res.status).toBe(401);
    expect(m.videos).not.toHaveBeenCalled();
    expect(m.materials).not.toHaveBeenCalled();
  });

  it("refuses a caller with the wrong cron secret", async () => {
    const res = await GET(
      new Request(CRON_URL, { headers: { authorization: "Bearer nope" } }),
    );
    expect(res.status).toBe(401);
    expect(m.videos).not.toHaveBeenCalled();
    expect(m.materials).not.toHaveBeenCalled();
  });

  it("sweeps abandoned video and classroom file uploads, handing storage over lazily", async () => {
    const res = await GET(authorized());
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      success: true,
      removed: 1,
      failed: 0,
      unusedMessageFiles: { removed: 2, failed: 0 },
      materials: { removed: 2, failed: 1 },
      unusedVideoFiles: { scanned: 9, removed: 3, failed: 0 },
      unusedFeedImages: { removed: 4, failed: 0 },
    });
    expect(m.images).toHaveBeenCalledWith({ payload: m.payload });
    expect(m.unused).toHaveBeenCalledWith({
      payload: m.payload,
      storage: m.getObjectStorage,
    });
    expect(m.videos).toHaveBeenCalledWith({
      payload: m.payload,
      storage: m.getVideoStorage,
    });
    expect(m.materials).toHaveBeenCalledWith({
      payload: m.payload,
      storage: m.getObjectStorage,
    });
    expect(m.getObjectStorage).not.toHaveBeenCalled();
    expect(m.getVideoStorage).not.toHaveBeenCalled();
  });

  it("cleans up abandoned gallery uploads, announcing the batches it closes, and sweeps unused gallery files", async () => {
    const res = await GET(authorized());
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      success: true,
      gallery: { removed: 5, failed: 0, batchesClosed: 2, batchesDeleted: 1 },
      unusedGalleryFiles: { scanned: 7, removed: 1, failed: 0 },
    });
    expect(m.gallery).toHaveBeenCalledWith({
      payload: m.payload,
      db: m.db,
      storage: m.getObjectStorage,
    });
    expect(m.unusedGallery).toHaveBeenCalledWith({
      payload: m.payload,
      storage: m.getObjectStorage,
    });
    // The sweep runs after the abandoned uploads are gone.
    expect(m.unusedGallery.mock.invocationCallOrder[0]).toBeGreaterThan(
      m.gallery.mock.invocationCallOrder[0]!,
    );
  });

  it("reports a failed gallery cleanup without losing the other results", async () => {
    m.gallery.mockRejectedValue(new Error("db down"));
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const res = await GET(authorized());
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      removed: 1,
      materials: { removed: 2, failed: 1 },
      gallery: null,
      unusedGalleryFiles: { scanned: 7, removed: 1, failed: 0 },
    });
    expect(error).toHaveBeenCalledWith(
      "[video-uploads-cleanup] gallery sweep failed",
      expect.any(Error),
    );
    error.mockRestore();
  });

  it("reports a failed unused gallery files sweep without losing the other results", async () => {
    m.unusedGallery.mockRejectedValue(new Error("s3 down"));
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const res = await GET(authorized());
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      gallery: { removed: 5, failed: 0, batchesClosed: 2, batchesDeleted: 1 },
      unusedGalleryFiles: null,
      unusedVideoFiles: { scanned: 9, removed: 3, failed: 0 },
    });
    expect(error).toHaveBeenCalledWith(
      "[video-uploads-cleanup] unused gallery files sweep failed",
      expect.any(Error),
    );
    error.mockRestore();
  });

  it("still sweeps classroom files when the video sweep throws, and reports the failure", async () => {
    m.videos.mockRejectedValue(new Error("db down"));
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const res = await GET(authorized());
    expect(m.materials).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      removed: null,
      failed: null,
      materials: { removed: 2, failed: 1 },
    });
    expect(error).toHaveBeenCalledWith(
      "[video-uploads-cleanup] videos sweep failed",
      expect.any(Error),
    );
    error.mockRestore();
  });

  it("still sweeps videos when the classroom file sweep throws, and reports the failure", async () => {
    m.materials.mockRejectedValue(new Error("db down"));
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const res = await GET(authorized());
    expect(m.videos).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      removed: 1,
      failed: 0,
      materials: null,
    });
    expect(error).toHaveBeenCalledWith(
      "[video-uploads-cleanup] materials sweep failed",
      expect.any(Error),
    );
    error.mockRestore();
  });

  it("reports a failed unused-file sweep without losing the other results", async () => {
    m.unused.mockRejectedValue(new Error("s3 down"));
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const res = await GET(authorized());
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      removed: 1,
      materials: { removed: 2, failed: 1 },
      unusedVideoFiles: null,
    });
    expect(error).toHaveBeenCalledWith(
      "[video-uploads-cleanup] unused video files sweep failed",
      expect.any(Error),
    );
    error.mockRestore();
  });

  it("skips the unused-file sweep outside production, which shares the bucket", async () => {
    m.ownsStorage.mockReturnValue(false);
    const res = await GET(authorized());
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      success: true,
      unusedVideoFiles: { skipped: "not production" },
      unusedFeedImages: { skipped: "not production" },
      unusedProfilePhotos: { skipped: "not production" },
      unusedGalleryFiles: { skipped: "not production" },
      gallery: { removed: 5, failed: 0, batchesClosed: 2, batchesDeleted: 1 },
    });
    expect(m.unused).not.toHaveBeenCalled();
    expect(m.images).not.toHaveBeenCalled();
    expect(m.photos).not.toHaveBeenCalled();
    expect(m.unusedGallery).not.toHaveBeenCalled();
    expect(m.videos).toHaveBeenCalledTimes(1);
    expect(m.gallery).toHaveBeenCalledTimes(1);
  });

  it("reports a failed feed image sweep without losing the other results", async () => {
    m.images.mockRejectedValue(new Error("db down"));
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const res = await GET(authorized());
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      unusedVideoFiles: { scanned: 9, removed: 3, failed: 0 },
      unusedFeedImages: null,
    });
    expect(error).toHaveBeenCalledWith(
      "[video-uploads-cleanup] unused feed images sweep failed",
      expect.any(Error),
    );
    error.mockRestore();
  });

  it("sweeps the profile photos no member shows", async () => {
    const res = await GET(authorized());
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toMatchObject({
      success: true,
      unusedProfilePhotos: { removed: 6, failed: 0 },
    });
    expect(m.photos).toHaveBeenCalledWith({ db: m.db, payload: m.payload });
  });

  it("reports a failed profile photo sweep without losing the other results", async () => {
    m.photos.mockRejectedValue(new Error("db down"));
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    const res = await GET(authorized());
    expect(res.status).toBe(500);
    await expect(res.json()).resolves.toMatchObject({
      success: false,
      unusedFeedImages: { removed: 4, failed: 0 },
      unusedProfilePhotos: null,
    });
    expect(error).toHaveBeenCalledWith(
      "[video-uploads-cleanup] unused profile photos sweep failed",
      expect.any(Error),
    );
    error.mockRestore();
  });
});
