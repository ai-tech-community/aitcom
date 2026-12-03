import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

import {
  PUBLIC_OPERATION_NAMES,
  PUBLIC_OPERATIONS,
  publicInputSchema,
} from "@/lib/public-api/contract";
import { runPublicOperation } from "@/server/public-api/run";
import { READ_ONLY } from "@/server/mcp/tool-annotations";

/** Takes one read from the caller's budget. */
export type ReadBudget = () => { allowed: boolean; retryAfterSecs: number };

function failure(error: Record<string, unknown>): CallToolResult {
  return {
    isError: true,
    content: [{ type: "text", text: JSON.stringify(error) }],
  };
}

/**
 * The public read API as tools: same names, parameters and results as REST.
 * These bypass tRPC, so the caller's budget is taken here.
 */
export function registerPublicReadTools(server: McpServer, take: ReadBudget) {
  for (const name of PUBLIC_OPERATION_NAMES) {
    const { title, description, result } = PUBLIC_OPERATIONS[name];
    server.registerTool(
      name,
      {
        title,
        description,
        // The strict schema, so an unknown parameter is refused as over REST.
        inputSchema: publicInputSchema(name),
        outputSchema: result.shape,
        annotations: READ_ONLY,
      },
      async (input: unknown): Promise<CallToolResult> => {
        const budget = take();
        if (!budget.allowed) {
          return failure({
            code: "rate_limit_exceeded",
            detail: `Too many reads. Try again in ${budget.retryAfterSecs} seconds.`,
          });
        }
        const outcome = await runPublicOperation(name, input);
        switch (outcome.kind) {
          case "ok":
            return {
              structuredContent: outcome.result,
              content: [{ type: "text", text: JSON.stringify(outcome.result) }],
            };
          case "invalid":
            return failure({
              code: "invalid_parameters",
              errors: outcome.errors,
            });
          case "not-found":
            return failure({
              code: "not_found",
              detail: "There is no public item with this slug. Search first.",
            });
          case "unavailable":
            return failure({
              code: "unavailable",
              detail: "The data cannot be read right now. Try again shortly.",
            });
        }
      },
    );
  }
}
