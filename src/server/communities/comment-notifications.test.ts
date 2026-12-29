// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { notifyPostAuthorAfterComment } from "./comment-notifications";

type Hook = ReturnType<typeof notifyPostAuthorAfterComment>;

afterEach(() => vi.restoreAllMocks());

describe("notifyPostAuthorAfterComment", () => {
  it("reads the post outside the comment's transaction, so a failed read cannot undo the comment", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const findByID = vi.fn().mockRejectedValue(new Error("database is gone"));
    const doc = { id: 7, authorId: "commenter", post: 3 };
    const req = { transactionID: "saving-the-comment", payload: { findByID } };
    const hook = notifyPostAuthorAfterComment(async () => ({}) as never);

    await expect(
      hook({ doc, operation: "create", req } as unknown as Parameters<Hook>[0]),
    ).resolves.toBeUndefined();

    // Payload rolls back the transaction of the `req` a failed read was given.
    expect(findByID).toHaveBeenCalledTimes(1);
    expect(findByID).toHaveBeenCalledWith({
      collection: "feed-posts",
      id: 3,
      depth: 0,
    });
    expect(log).toHaveBeenCalled();
  });
});
