"use client";

import { useEffect } from "react";

import { PUBLIC_API_BASE_PATH } from "@/lib/public-api/base-path";
import type { PublicApiIndex } from "@/lib/public-api/openapi";

import { findModelContext, registerBrowserTools } from "./register-tools";

/** Registers the read tools in browsers with WebMCP. Renders nothing. */
export function WebMcpTools() {
  useEffect(() => {
    const context = findModelContext();
    if (!context) return;
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      try {
        const response = await fetch(PUBLIC_API_BASE_PATH, {
          credentials: "omit",
          signal,
        });
        if (!response.ok) return;
        const { operations } = (await response.json()) as PublicApiIndex;
        if (!signal.aborted) registerBrowserTools(context, operations, signal);
      } catch (error) {
        if (!signal.aborted) console.warn("[webmcp] no tools", error);
      }
    })();
    return () => controller.abort();
  }, []);
  return null;
}
