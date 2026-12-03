import { afterEach, describe, expect, it, vi } from "vitest";

import { publicApiIndex } from "@/lib/public-api/openapi";

import {
  registerBrowserTools,
  toolRequestPath,
  type ModelContext,
} from "./register-tools";

afterEach(() => vi.unstubAllGlobals());

describe("browser tools", () => {
  it("puts path parameters in the path and the rest in the query", () => {
    expect(toolRequestPath("/api/v1/events/{slug}", { slug: "a/b" })).toBe(
      "/api/v1/events/a%2Fb",
    );
    expect(
      toolRequestPath("/api/v1/events", { q: "ai & art", page: 2, type: null }),
    ).toBe("/api/v1/events?q=ai+%26+art&page=2");
  });

  it("offers every operation and reads without the visitor's session", async () => {
    const registerTool = vi.fn<ModelContext["registerTool"]>();
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"data":[]}'));
    vi.stubGlobal("fetch", fetchMock);
    const { operations } = publicApiIndex();

    registerBrowserTools(
      { registerTool },
      operations,
      new AbortController().signal,
    );

    expect(registerTool).toHaveBeenCalledTimes(operations.length);
    const [tool] = registerTool.mock.calls[0]!;
    expect(await tool.execute({ q: "ai" })).toBe('{"data":[]}');
    expect(fetchMock).toHaveBeenCalledWith("/api/v1/events?q=ai", {
      credentials: "omit",
    });
  });
});
