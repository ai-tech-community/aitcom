// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { inboxRouter } from "@/server/api/routers/inbox";

const storage = vi.hoisted(() => ({
  presignUpload: vi.fn(),
  signedGetUrl: vi.fn(),
}));
vi.mock("@/env", () => ({ env: {} }));
vi.mock("@/server/db", () => ({ db: {} }));
// The router imports reach the Payload config, which needs DATABASE_URL.
vi.mock("@/server/payload", () => ({ getPayloadClient: vi.fn() }));
vi.mock("@/server/better-auth", () => ({ auth: {} }));
vi.mock("@/server/media/object-storage", () => ({
  getObjectStorage: () => storage,
}));
const input = {
  conversationId: "room-a",
  id: "3cc4fddd-ac93-4144-95a8-af99cbfdf31c",
};
function caller(
  type: string,
  users: string[],
  attachment?: Record<string, unknown>,
) {
  const select = vi
    .fn()
    .mockReturnValueOnce({
      from: () => ({ where: async () => users.map((id) => ({ id })) }),
    })
    .mockReturnValueOnce({
      from: () => ({
        innerJoin: () => ({
          where: async () => (attachment ? [{ attachment }] : []),
        }),
      }),
    });
  return inboxRouter.createCaller({
    session: { user: { id: "ada" } },
    db: {
      query: { conversations: { findFirst: async () => ({ type }) } },
      select,
    },
  } as never);
}
describe("private message files", () => {
  it("requires participation before signing a download or upload", async () => {
    await expect(caller("dm", ["bob"]).fileUrl(input)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
    await expect(
      caller("dm", ["bob"]).prepareFile({
        conversationId: input.conversationId,
        name: "a.pdf",
        bytes: 128,
      }),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(storage.signedGetUrl).not.toHaveBeenCalled();
    expect(storage.presignUpload).not.toHaveBeenCalled();
  });
  it("binds the upload to the sender, conversation, content type, and size", async () => {
    storage.presignUpload.mockResolvedValue({ url: "upload", fields: {} });
    const { id } = await caller("dm", ["ada"]).prepareFile({
      conversationId: "room-a",
      name: "budget.xlsx",
      bytes: 12000,
    });
    expect(storage.presignUpload).toHaveBeenCalledWith({
      key: "private/messages/room-a/ada/" + id,
      contentType:
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      maxBytes: 12000,
    });
  });

  it("rejects oversized and unsupported uploads", async () => {
    const api = caller("dm", ["ada"]);
    for (const [name, bytes] of [
      ["notes.pdf", 25 * 1024 * 1024 + 1],
      ["app.exe", 128],
    ] as const) {
      await expect(
        api.prepareFile({ conversationId: "room-a", name, bytes }),
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    }
  });

  it("refuses an attachment absent from the recipient's conversation", async () => {
    await expect(caller("dm", ["ada"]).fileUrl(input)).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
  it("signs a document as a download with its stored filename", async () => {
    storage.signedGetUrl.mockResolvedValue("signed-url");
    await expect(
      caller("dm", ["ada"], {
        objectKey: "private/messages/key",
        title: "notes.pdf",
        kind: "file",
      }).fileUrl(input),
    ).resolves.toBe("signed-url");
    expect(storage.signedGetUrl).toHaveBeenCalledWith("private/messages/key", {
      downloadName: "notes.pdf",
      disposition: "attachment",
      contentType: "application/pdf",
    });
  });
});
