import {
  PUBLIC_OPERATIONS,
  publicInputSchema,
  type PublicInput,
  type PublicOperationName,
  type PublicResult,
} from "@/lib/public-api/contract";

import { getCommunity, searchCommunities } from "./communities";
import { getEvent, searchEvents } from "./events";
import { getJob, searchJobs } from "./jobs";
import { getStartup, searchStartups } from "./startups";

type Handlers = {
  [N in PublicOperationName]: (
    input: PublicInput<N>,
  ) => Promise<PublicResult<N> | null>;
};

const HANDLERS: Handlers = {
  "search-events": searchEvents,
  "get-event": getEvent,
  "search-jobs": searchJobs,
  "get-job": getJob,
  "search-startups": searchStartups,
  "get-startup": getStartup,
  "search-communities": searchCommunities,
  "get-community": getCommunity,
};

export type ParameterError = { parameter: string; message: string };

export type PublicOutcome =
  | { kind: "ok"; result: Record<string, unknown> }
  | { kind: "invalid"; errors: ParameterError[] }
  | { kind: "not-found" }
  | { kind: "unavailable" };

/**
 * Runs one operation for any door (REST, MCP). The result is parsed with the
 * published schema, which drops every field the contract does not name.
 */
export async function runPublicOperation(
  name: PublicOperationName,
  rawInput: unknown,
): Promise<PublicOutcome> {
  const input = publicInputSchema(name).safeParse(rawInput);
  if (!input.success) {
    return {
      kind: "invalid",
      errors: input.error.issues.flatMap((issue) =>
        issue.code === "unrecognized_keys"
          ? issue.keys.map((parameter) => ({
              parameter,
              message: "Unknown parameter.",
            }))
          : [{ parameter: issue.path.join("."), message: issue.message }],
      ),
    };
  }
  try {
    const handler = HANDLERS[name] as (value: unknown) => Promise<unknown>;
    const result = await handler(input.data);
    if (result === null) return { kind: "not-found" };
    return { kind: "ok", result: PUBLIC_OPERATIONS[name].result.parse(result) };
  } catch (error) {
    console.error(`[public-api] ${name} failed`, error);
    return { kind: "unavailable" };
  }
}
