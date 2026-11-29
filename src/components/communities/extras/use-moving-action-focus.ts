"use client";

import { useCallback, useRef } from "react";

/** Keep focus on an action that can move between the empty state and header. */
export function useMovingActionFocus() {
  const action = useRef<HTMLButtonElement | null>(null);
  const restoreOnMount = useRef(false);

  const actionRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    action.current = button;
    if (restoreOnMount.current) {
      restoreOnMount.current = false;
      button.focus();
    }
    return () => {
      if (button.ownerDocument.activeElement === button) {
        restoreOnMount.current = true;
      }
      action.current = null;
    };
  }, []);

  const restore = useCallback(() => {
    if (!action.current) {
      restoreOnMount.current = true;
      return false;
    }
    action.current.focus();
    return true;
  }, []);

  return { actionRef, restore };
}
