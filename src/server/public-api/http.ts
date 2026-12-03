import { matchPublicOperation } from "@/lib/public-api/match";
import { openApiDocument, publicApiIndex } from "@/lib/public-api/openapi";
import {
  PUBLIC_API_READS_PER_MINUTE,
  PUBLIC_OPERATIONS,
} from "@/lib/public-api/contract";
import { absoluteLocaleUrl, CANONICAL_SITE_ORIGIN } from "@/lib/metadata";
import { clientIpFromHeaders } from "@/server/rate-limit/client-ip";

import { checkPublicReadLimit } from "./rate-limit";
import { runPublicOperation, type ParameterError } from "./run";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Cross-Origin-Resource-Policy": "cross-origin",
  "Access-Control-Expose-Headers":
    "RateLimit-Limit, RateLimit-Remaining, RateLimit-Reset, Retry-After",
};

const DISCOVERY_LINK = `<${CANONICAL_SITE_ORIGIN}/openapi.json>; rel="service-desc"; type="application/vnd.oai.openapi+json"`;

const PROBLEMS = {
  invalid_parameters: [400, "Invalid parameters"],
  not_found: [404, "Not found"],
  method_not_allowed: [405, "Method not allowed"],
  rate_limit_exceeded: [429, "Too many requests"],
  unavailable: [503, "Temporarily unavailable"],
} as const;

/** RFC 9457 problem details, the one error shape of the API. */
function problem(
  code: keyof typeof PROBLEMS,
  detail: string,
  headers: Record<string, string>,
  errors?: ParameterError[],
): Response {
  const [status, title] = PROBLEMS[code];
  return Response.json(
    {
      type: `${absoluteLocaleUrl("en", "/developers")}#errors`,
      title,
      status,
      code,
      detail,
      ...(errors ? { errors } : {}),
    },
    {
      status,
      headers: {
        ...CORS_HEADERS,
        "Cache-Control": "no-store",
        Link: DISCOVERY_LINK,
        ...headers,
        "Content-Type": "application/problem+json",
      },
    },
  );
}

/** Repeated parameters reach the schema as an array, which it refuses. */
function queryObject(params: URLSearchParams): Record<string, unknown> {
  return Object.fromEntries(
    [...new Set(params.keys())].map((key) => {
      const values = params.getAll(key);
      return [key, values.length > 1 ? values : values[0]];
    }),
  );
}

export async function handlePublicApiGet(
  request: Request,
  segments: readonly string[],
): Promise<Response> {
  const limit = checkPublicReadLimit(clientIpFromHeaders(request.headers));
  const limitHeaders: Record<string, string> = {
    "RateLimit-Limit": String(PUBLIC_API_READS_PER_MINUTE),
    "RateLimit-Remaining": String(limit.remaining),
    "RateLimit-Reset": String(limit.resetAfterSecs),
  };
  if (!limit.allowed) {
    return problem(
      "rate_limit_exceeded",
      `The limit is ${PUBLIC_API_READS_PER_MINUTE} requests per minute. Try again in ${limit.retryAfterSecs} seconds.`,
      { ...limitHeaders, "Retry-After": String(limit.retryAfterSecs) },
    );
  }

  // The limit headers belong to one caller, so shared caches may not keep it.
  const ok = (body: unknown) =>
    Response.json(body, {
      headers: {
        ...CORS_HEADERS,
        ...limitHeaders,
        "Cache-Control": "private, max-age=60",
        Link: DISCOVERY_LINK,
      },
    });

  const path = segments.join("/");
  if (path === "") return ok(publicApiIndex());
  if (path === "openapi.json") return ok(openApiDocument());

  const match = matchPublicOperation(segments);
  if (!match) {
    return problem(
      "not_found",
      "There is no such path. GET /api/v1 lists every path.",
      limitHeaders,
    );
  }

  const query = queryObject(new URL(request.url).searchParams);
  // A path parameter given again in the query is an unknown parameter.
  const repeated = Object.keys(match.pathParams).filter((key) => key in query);
  const outcome =
    repeated.length > 0
      ? {
          kind: "invalid" as const,
          errors: repeated.map((parameter) => ({
            parameter,
            message: "Give it in the path only.",
          })),
        }
      : await runPublicOperation(match.name, { ...query, ...match.pathParams });

  switch (outcome.kind) {
    case "ok":
      return ok(outcome.result);
    case "invalid":
      return problem(
        "invalid_parameters",
        "Correct the parameters listed in errors.",
        limitHeaders,
        outcome.errors,
      );
    case "not-found":
      return problem(
        "not_found",
        `There is no public item with this slug. Search ${PUBLIC_OPERATIONS[match.name].tag.toLowerCase()} to find one.`,
        limitHeaders,
      );
    case "unavailable":
      return problem(
        "unavailable",
        "The data cannot be read right now. Try again shortly.",
        { ...limitHeaders, "Retry-After": "30" },
      );
  }
}

export function methodNotAllowed(): Response {
  return problem("method_not_allowed", "This API is read only. Use GET.", {
    Allow: "GET, HEAD, OPTIONS",
  });
}

export function preflight(): Response {
  return new Response(null, {
    status: 204,
    headers: {
      ...CORS_HEADERS,
      Allow: "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Headers": "Accept, Content-Type",
      "Access-Control-Max-Age": "86400",
    },
  });
}
