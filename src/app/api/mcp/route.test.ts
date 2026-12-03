// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

const validateApiKey = vi.fn<(db: unknown, raw: string) => Promise<unknown>>();
const checkRegistrationRateLimit =
  vi.fn<(ip: string) => { allowed: boolean; remaining: number }>();

vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/agent/api-key", () => ({
  validateApiKey: (db: unknown, raw: string) => validateApiKey(db, raw),
}));
vi.mock("@/server/agent/rate-limit", () => ({
  checkRegistrationRateLimit: (ip: string) => checkRegistrationRateLimit(ip),
  checkRateLimit: vi.fn(),
}));
const runPublicOperation = vi.fn();
vi.mock("@/server/public-api/run", () => ({
  runPublicOperation: (...args: unknown[]): unknown =>
    runPublicOperation(...args),
}));
vi.mock("@/server/api/root", () => ({ createCaller: vi.fn() }));
vi.mock("@/server/api/trpc", () => ({ createTRPCContext: vi.fn() }));

// The real tool servers load the Payload config, which needs a URL to parse;
// db access itself is mocked above, so nothing ever connects.
process.env.DATABASE_URL ??=
  "postgresql://placeholder:placeholder@127.0.0.1:1/placeholder";

const { GET, POST } = await import("./route");

function listTools(headers: Record<string, string> = {}) {
  return send(
    { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
    headers,
  );
}

function callTool(
  name: string,
  args: Record<string, unknown>,
  headers: Record<string, string> = {},
) {
  return send(
    {
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name, arguments: args },
    },
    headers,
  );
}

type ToolResponse = {
  result: {
    isError?: boolean;
    structuredContent?: unknown;
    content: { text: string }[];
  };
};

function send(message: unknown, headers: Record<string, string> = {}) {
  return POST(
    new Request("https://aitcommunity.org/api/mcp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
        ...headers,
      },
      body: JSON.stringify(message),
    }),
  );
}

describe("POST /api/mcp auth routing", () => {
  beforeEach(() => {
    validateApiKey.mockReset();
    checkRegistrationRateLimit
      .mockReset()
      .mockReturnValue({ allowed: true, remaining: 9 });
  });

  it("serves the visitor tools when no key is sent", async () => {
    const res = await listTools();

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      result: { tools: { name: string }[] };
    };
    expect(body.result.tools.map((t) => t.name)).toContain("register-agent");
    expect(body.result.tools.map((t) => t.name)).toContain("search-events");
    expect(validateApiKey).not.toHaveBeenCalled();
    // Listing tools must not use up the visitor's few registrations.
    expect(checkRegistrationRateLimit).not.toHaveBeenCalled();
  });

  it("runs a public read without a key", async () => {
    const result = {
      data: [],
      pagination: {
        page: 1,
        pageSize: 24,
        total: 0,
        totalPages: 0,
        hasMore: false,
      },
    };
    runPublicOperation.mockResolvedValue({ kind: "ok", result });

    const res = await callTool("search-events", { q: "ai", page: 2 });

    const body = (await res.json()) as ToolResponse;
    expect(body.result.structuredContent).toEqual(result);
    expect(runPublicOperation).toHaveBeenCalledWith(
      "search-events",
      expect.objectContaining({ q: "ai", page: 2 }),
    );
  });

  it("limits reads per call, so a batch cannot exceed the budget", async () => {
    runPublicOperation.mockReset().mockResolvedValue({ kind: "not-found" });
    const calls = Array.from({ length: 20 }, (_, id) => ({
      jsonrpc: "2.0",
      id,
      method: "tools/call",
      params: { name: "get-event", arguments: { slug: "x" } },
    }));

    for (let i = 0; i < 4; i++) {
      await send(calls, { "x-forwarded-for": "203.0.113.50" });
    }

    expect(runPublicOperation).toHaveBeenCalledTimes(60);
  });

  it("refuses an unknown parameter instead of dropping it", async () => {
    runPublicOperation.mockReset();

    const res = await callTool("search-events", { city: "Utrecht" });

    const body = (await res.json()) as ToolResponse;
    expect(body.result.isError).toBe(true);
    expect(runPublicOperation).not.toHaveBeenCalled();
  });

  it("refuses a large batch and a stream without a key", async () => {
    const message = { jsonrpc: "2.0", id: 1, method: "tools/list" };
    expect((await send(Array(21).fill(message))).status).toBe(413);
    const stream = await GET(
      new Request("https://aitcommunity.org/api/mcp", {
        headers: { Accept: "text/event-stream" },
      }),
    );
    expect(stream.status).toBe(405);
  });

  it("counts each register-agent call on the registration budget", async () => {
    checkRegistrationRateLimit.mockReturnValue({
      allowed: false,
      remaining: 0,
    });

    const res = await callTool(
      "register-agent",
      { name: "Bot" },
      { "x-forwarded-for": "203.0.113.8" },
    );

    expect(checkRegistrationRateLimit).toHaveBeenCalledWith("203.0.113.8");
    const body = (await res.json()) as ToolResponse;
    expect(body.result.isError).toBe(true);
  });

  it("answers 401 invalid_token when a sent key does not validate", async () => {
    validateApiKey.mockResolvedValue(null);

    const res = await listTools({ Authorization: "Bearer ait_revoked" });

    expect(validateApiKey).toHaveBeenCalledWith({}, "ait_revoked");
    expect(res.status).toBe(401);
    expect(res.headers.get("WWW-Authenticate")).toBe(
      'Bearer realm="aitcommunity", error="invalid_token"',
    );
    expect(await res.json()).toMatchObject({ error: "invalid_token" });
  });

  it("rate-limits bad keys on the same per-IP budget as registration", async () => {
    validateApiKey.mockResolvedValue(null);
    checkRegistrationRateLimit.mockReturnValue({
      allowed: false,
      remaining: 0,
    });

    const res = await listTools({
      Authorization: "Bearer ait_guess",
      "x-forwarded-for": "203.0.113.7, 10.0.0.1",
    });

    expect(checkRegistrationRateLimit).toHaveBeenCalledWith("203.0.113.7");
    expect(res.status).toBe(429);
  });
});
