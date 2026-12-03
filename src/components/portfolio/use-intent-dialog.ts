"use client";

import { useEffect, useState } from "react";

import { PORTFOLIO_INTENT_PARAMS } from "@/lib/portfolio-routes";

/**
 * Dialog state that starts open when the visitor returns from sign-in to
 * finish what they started. The intent is then dropped from the address, so
 * a reload or a copied link does not open the dialog again.
 */
export function useIntentDialog(intended: boolean) {
  const [open, setOpen] = useState(intended);

  useEffect(() => {
    if (!intended) return;
    const url = new URL(window.location.href);
    for (const param of PORTFOLIO_INTENT_PARAMS) url.searchParams.delete(param);
    window.history.replaceState(null, "", url);
  }, [intended]);

  return [open, setOpen] as const;
}
