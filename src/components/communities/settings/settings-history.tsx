"use client";

import { useEffect, useLayoutEffect } from "react";

const entryIndexKey = "aitSettingsHistoryIndex";
const historyUpdated = "aitsettingshistoryupdated";
let traversalGuard: ((event: PopStateEvent) => void) | undefined;

export function registerSettingsTraversalGuard(
  guard: (event: PopStateEvent) => void,
) {
  traversalGuard = guard;
  return () => {
    if (traversalGuard === guard) traversalGuard = undefined;
  };
}

function browserNavigation() {
  return (
    window as Window & {
      navigation?: EventTarget & { currentEntry?: { index: number } };
    }
  ).navigation;
}

export function settingsHistoryIndex(state: unknown = history.state) {
  const index = browserNavigation()?.currentEntry?.index;
  if (index !== undefined && index >= 0) return index;
  if (state && typeof state === "object" && entryIndexKey in state) {
    const storedIndex = state[entryIndexKey];
    if (typeof storedIndex === "number") return storedIndex;
  }
}

export function onSettingsHistoryUpdate(update: () => void) {
  const navigation = browserNavigation();
  function onEntryChange(event: Event & { navigationType?: string }) {
    if (event.navigationType === "push" || event.navigationType === "replace")
      update();
  }
  navigation?.addEventListener("currententrychange", onEntryChange);
  window.addEventListener(historyUpdated, update);
  return () => {
    navigation?.removeEventListener("currententrychange", onEntryChange);
    window.removeEventListener(historyUpdated, update);
  };
}

export function SettingsHistory() {
  // Install before Next's passive history listener. Chromium dispatches
  // popstate on Window itself, where registration order can determine who
  // handles the traversal before React unmounts the dirty page.
  useLayoutEffect(() => {
    const onPopState = (event: PopStateEvent) => traversalGuard?.(event);
    window.addEventListener("popstate", onPopState, true);
    return () => window.removeEventListener("popstate", onPopState, true);
  }, []);

  // Older browsers need indexed history entries. Wait until Next has
  // installed its push/replace wrappers so they stay inside this adapter.
  useEffect(() => {
    if (browserNavigation()?.currentEntry) return;

    let stopTracking: (() => void) | undefined;
    const initialize = setTimeout(() => {
      stopTracking = trackHistory();
    }, 0);
    return () => {
      clearTimeout(initialize);
      stopTracking?.();
    };
  }, []);

  return null;
}

function trackHistory() {
  // Capture exact method references so cleanup can restore them.
  /* eslint-disable @typescript-eslint/unbound-method */
  const push = history.pushState;
  const replace = history.replaceState;
  /* eslint-enable @typescript-eslint/unbound-method */
  const currentIndex = () => settingsHistoryIndex() ?? 0;
  const pushIndexed: History["pushState"] = (data, unused, url) => {
    push.call(
      history,
      { ...data, [entryIndexKey]: currentIndex() + 1 },
      unused,
      url,
    );
    window.dispatchEvent(new Event(historyUpdated));
  };
  const replaceIndexed: History["replaceState"] = (data, unused, url) => {
    replace.call(
      history,
      { ...data, [entryIndexKey]: currentIndex() },
      unused,
      url,
    );
    window.dispatchEvent(new Event(historyUpdated));
  };

  // Preserve Next's history payload, including its router tree.
  replaceIndexed(history.state, "");
  history.pushState = pushIndexed;
  history.replaceState = replaceIndexed;
  return () => {
    if (history.pushState === pushIndexed) history.pushState = push;
    if (history.replaceState === replaceIndexed) history.replaceState = replace;
  };
}
