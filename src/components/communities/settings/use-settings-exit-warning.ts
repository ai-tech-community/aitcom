"use client";

import { useContext, useEffect } from "react";
import { useTranslations } from "next-intl";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import { useConfirm } from "@/components/confirm-dialog";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { registerSettingsNavigationGuard } from "@/lib/communities/settings-navigation";
import {
  onSettingsHistoryUpdate,
  registerSettingsTraversalGuard,
  settingsHistoryIndex,
} from "./settings-history";

function samePage(from: URL, to: URL) {
  return from.origin === to.origin && from.pathname === to.pathname;
}

/** Protect a dirty settings form before leaving its route. */
export function useSettingsExitWarning(dirty: boolean) {
  const t = useTranslations("redesign.adminSettings.general");
  const enabled = isOpenCommunitiesEnabled();
  const confirm = useConfirm();
  const router = useContext(AppRouterContext);

  useEffect(() => {
    if (!enabled || !dirty) return;

    let active = true;
    let asking = false;
    let replaying = false;
    let allowUnload = false;
    let resetUnload: ReturnType<typeof setTimeout> | undefined;
    let sourceIndex = settingsHistoryIndex();
    let sourceUrl = new URL(location.href);
    let restored: (() => void) | undefined;
    let approvedIndex: number | undefined;

    async function ask(proceed: () => void, returnFocus?: HTMLElement | null) {
      if (asking) return;
      asking = true;
      const leave = await confirm({
        title: t("dirty"),
        description: t("leave"),
        confirmLabel: t("leaveAction"),
        contentClassName: "settings-confirm",
        returnFocus: () => returnFocus ?? null,
      });
      asking = false;
      if (active && leave) proceed();
    }

    function permitUnload() {
      allowUnload = true;
      clearTimeout(resetUnload);
      resetUnload = setTimeout(() => {
        allowUnload = false;
      }, 1000);
    }

    function warnBeforeUnload(event: BeforeUnloadEvent) {
      if (allowUnload) return;
      event.preventDefault();
      event.returnValue = true;
    }

    function warnBeforeLink(event: MouseEvent) {
      if (
        replaying ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        (link.target && link.target !== "_self") ||
        link.hasAttribute("download") ||
        samePage(new URL(location.href), new URL(link.href))
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      void ask(() => {
        if (!link.isConnected) return;
        // Replay the link so Next.js retains its scroll and navigation behavior.
        replaying = true;
        permitUnload();
        const followedNatively = link.dispatchEvent(
          new MouseEvent("click", {
            bubbles: true,
            cancelable: true,
            composed: true,
          }),
        );
        replaying = false;
        if (!followedNatively) allowUnload = false;
      }, link);
    }

    function warnBeforeTraversal(event: PopStateEvent) {
      const destinationIndex = settingsHistoryIndex(event.state);
      const destinationUrl = new URL(location.href);

      if (destinationIndex === approvedIndex && approvedIndex !== undefined) {
        approvedIndex = undefined;
      } else if (restored && destinationIndex === sourceIndex) {
        event.stopImmediatePropagation();
        const onRestored = restored;
        restored = undefined;
        onRestored();
        return;
      } else if (
        sourceIndex !== undefined &&
        destinationIndex !== undefined &&
        destinationIndex !== sourceIndex &&
        !samePage(sourceUrl, destinationUrl)
      ) {
        // The browser already moved the history pointer. Keep Next on the
        // dirty screen, then restore the pointer without dropping Forward.
        event.stopImmediatePropagation();
        const distance = destinationIndex - sourceIndex;
        const focused = document.activeElement;
        restored = () => {
          void ask(
            () => {
              approvedIndex = destinationIndex;
              history.go(distance);
            },
            focused instanceof HTMLElement ? focused : null,
          );
        };
        history.go(-distance);
        return;
      }
      sourceIndex = destinationIndex;
      sourceUrl = destinationUrl;
    }

    function guardNavigation(href: string, navigate: () => void) {
      const current = new URL(location.href);
      const destination = new URL(href, current);
      if (!active || replaying || samePage(current, destination)) {
        navigate();
        return;
      }
      const focused = document.activeElement;
      void ask(
        () => {
          if (destination.origin !== current.origin) permitUnload();
          replaying = true;
          try {
            navigate();
          } finally {
            replaying = false;
          }
        },
        focused instanceof HTMLElement ? focused : null,
      );
    }

    // Guard direct next/navigation callers as well as localized callers.
    // Keep the original function identities for cleanup.
    /* eslint-disable @typescript-eslint/unbound-method */
    const push = router?.push;
    const replace = router?.replace;
    /* eslint-enable @typescript-eslint/unbound-method */
    const guardRouter =
      (navigate: NonNullable<typeof push>) =>
      (...args: Parameters<typeof navigate>) =>
        guardNavigation(args[0], () => navigate.apply(router, args));
    if (router && push && replace) {
      router.push = guardRouter(push);
      router.replace = guardRouter(replace);
    }

    const unregisterGuard = registerSettingsNavigationGuard(guardNavigation);
    const unregisterTraversal =
      registerSettingsTraversalGuard(warnBeforeTraversal);
    const stopTrackingHistory = onSettingsHistoryUpdate(() => {
      sourceIndex = settingsHistoryIndex();
      sourceUrl = new URL(location.href);
    });
    window.addEventListener("beforeunload", warnBeforeUnload);
    document.addEventListener("click", warnBeforeLink, true);
    return () => {
      active = false;
      unregisterGuard();
      unregisterTraversal();
      stopTrackingHistory();
      if (router && push && replace) {
        router.push = push;
        router.replace = replace;
      }
      window.removeEventListener("beforeunload", warnBeforeUnload);
      document.removeEventListener("click", warnBeforeLink, true);
      clearTimeout(resetUnload);
    };
  }, [confirm, dirty, enabled, router, t]);
}
