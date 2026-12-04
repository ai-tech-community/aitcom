"use client";

import { useEffect } from "react";

import { PORTFOLIO_INTENT_PARAMS } from "@/lib/portfolio-routes";

/**
 * Drops a sign-in intent (`?ask=`, `?add=`) from the address once the page
 * has read it, whether or not a dialog could open for it, so a reload or a
 * copied link never replays it.
 */
export function ClearIntent() {
  useEffect(() => {
    const url = new URL(window.location.href);
    for (const param of PORTFOLIO_INTENT_PARAMS) url.searchParams.delete(param);
    window.history.replaceState(null, "", url);
  }, []);
  return null;
}
