import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";

import { db } from "@/server/db";
import { validateApiKey } from "@/server/agent/api-key";
import { checkRegistrationRateLimit } from "@/server/agent/rate-limit";
import { createCaller } from "@/server/api/root";
import { createTRPCContext } from "@/server/api/trpc";
import {
  checkAnonymousMcpLimit,
  checkPublicReadLimit,
} from "@/server/public-api/rate-limit";
import { clientIpFromHeaders } from "@/server/rate-limit/client-ip";
import { MCP_SERVER_NAME } from "@/server/mcp/identity";
import {
  createMcpServer,
  createPublicMcpServer,
  type AgentKeyData,
} from "./server";

// ── Auth helper ─────────────────────────────────────────────────────────────
//
// NOTE: We do NOT call checkRateLimit here. Rate limiting is enforced inside
// the agentAuth tRPC middleware (trpc.ts), which runs on every tool invocation.
// Calling checkRateLimit twice would consume two tokens per request, halving
// the effective limit. The key is validated here only to route the request:
// a valid key reaches the authenticated server, where the tRPC middleware
// re-validates and rate-limits; a bad key gets 401; no key gets the public
// reads and registration. The public read tools bypass tRPC and take from the
// agent's budget themselves.

type AuthResult =
  | { kind: "anonymous" }
  | { kind: "invalid" }
  | { kind: "agent"; keyData: AgentKeyData };

async function authenticateRequest(req: Request): Promise<AuthResult> {
  const authHeader = req.headers.get("authorization");
  if (!authHeader?.startsWith("Bearer ")) return { kind: "anonymous" };

  const keyData = await validateApiKey(db, authHeader.slice(7));
  return keyData ? { kind: "agent", keyData } : { kind: "invalid" };
}

// A presented key that does not validate (unknown, revoked, or a suspended
// agent) is an auth failure, not an anonymous visit: answer 401 per RFC 6750
// so clients see the real problem instead of a silently shrunken tool list.
// Only a request with no credentials falls through to the visitor tools.
function invalidTokenResponse(): Response {
  return new Response(
    JSON.stringify({
      error: "invalid_token",
      error_description:
        "The API key is invalid, revoked, or belongs to a suspended agent. Omit the Authorization header to read public data or to register.",
    }),
    {
      status: 401,
      headers: {
        "Content-Type": "application/json",
        "WWW-Authenticate": `Bearer realm="${MCP_SERVER_NAME}", error="invalid_token"`,
      },
    },
  );
}

const MAX_ANONYMOUS_BATCH = 20;

function tooManyRequests(retryAfterSecs?: number): Response {
  return Response.json(
    { error: "Rate limit exceeded. Try again later." },
    {
      status: 429,
      headers: retryAfterSecs ? { "Retry-After": String(retryAfterSecs) } : {},
    },
  );
}

// ── Route handlers ──────────────────────────────────────────────────────────

async function handleMcpRequest(req: Request): Promise<Response> {
  const auth = await authenticateRequest(req);

  if (auth.kind === "agent") {
    const { keyData } = auth;
    const ctx = await createTRPCContext({ headers: req.headers });
    const caller = createCaller(ctx);
    const server = createMcpServer(caller, keyData);
    const transport = new WebStandardStreamableHTTPServerTransport({
      enableJsonResponse: true,
    });
    await server.connect(transport);
    return transport.handleRequest(req);
  }

  const ip = clientIpFromHeaders(req.headers);

  // A bad key shares the strict registration budget, so guessing keys never
  // buys more attempts than registering does.
  if (auth.kind === "invalid") {
    return checkRegistrationRateLimit(ip).allowed
      ? invalidTokenResponse()
      : tooManyRequests();
  }

  // The server is stateless: a visitor has no stream to open and no session
  // to end, and an open stream would hold a function for nothing.
  if (req.method !== "POST") {
    return Response.json(
      { error: "Use POST." },
      { status: 405, headers: { Allow: "POST" } },
    );
  }

  const messages = checkAnonymousMcpLimit(ip);
  if (!messages.allowed) return tooManyRequests(messages.retryAfterSecs);

  let parsedBody: unknown;
  try {
    parsedBody = await req.json();
  } catch {
    return Response.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (Array.isArray(parsedBody) && parsedBody.length > MAX_ANONYMOUS_BATCH) {
    return Response.json(
      { error: `Send at most ${MAX_ANONYMOUS_BATCH} messages at once.` },
      { status: 413 },
    );
  }

  // One request can carry several tool calls, so reads and registrations are
  // counted per call, not per request.
  const server = createPublicMcpServer({
    read: () => checkPublicReadLimit(ip),
    registration: () => checkRegistrationRateLimit(ip).allowed,
  });
  const transport = new WebStandardStreamableHTTPServerTransport({
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(req, { parsedBody });
}

export async function GET(req: Request) {
  return handleMcpRequest(req);
}

export async function POST(req: Request) {
  return handleMcpRequest(req);
}

export async function DELETE(req: Request) {
  return handleMcpRequest(req);
}
