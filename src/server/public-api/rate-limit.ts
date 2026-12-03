import { PUBLIC_API_READS_PER_MINUTE } from "@/lib/public-api/contract";
import { createPerUserLimit } from "@/server/rate-limit/per-user-window";

const limit = { windowMs: 60_000, max: PUBLIC_API_READS_PER_MINUTE };

/** Reads by one address, over REST and anonymous MCP together. */
export const checkPublicReadLimit = createPerUserLimit(limit);

/**
 * Anonymous MCP messages by one address. Separate from reads, because a
 * client sends several messages (initialize, list) around every read.
 */
export const checkAnonymousMcpLimit = createPerUserLimit({
  ...limit,
  max: PUBLIC_API_READS_PER_MINUTE * 2,
});
