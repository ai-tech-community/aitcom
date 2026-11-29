"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";

import { useConfirm } from "@/components/confirm-dialog";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";

/** Warn before following a link or leaving the document with an unsaved edit. */
export function useSettingsExitWarning(dirty: boolean) {
  const t = useTranslations("redesign.adminSettings.general");
  const enabled = isOpenCommunitiesEnabled();
  const confirm = useConfirm();

  useEffect(() => {
    if (!enabled || !dirty) return;

    let replaying = false;
    let allowUnload = false;
    let resetUnload: ReturnType<typeof setTimeout> | undefined;

    const warnBeforeUnload = (event: BeforeUnloadEvent) => {
      if (allowUnload) return;
      event.preventDefault();
      event.returnValue = true;
    };
    const warnBeforeLink = (event: MouseEvent) => {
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
        link.target === "_blank" ||
        link.hasAttribute("download")
      )
        return;
      const destination = new URL(link.href);
      if (
        destination.origin === location.origin &&
        destination.pathname === location.pathname
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      void confirmLink(link);
    };

    async function confirmLink(link: HTMLAnchorElement) {
      const leave = await confirm({
        title: t("dirty"),
        description: t("leave"),
        confirmLabel: t("leaveAction"),
        contentClassName: "settings-confirm",
        returnFocus: () => link,
      });
      if (!leave || !link.isConnected) return;

      // Replay the link so Next.js retains its own navigation and scroll behavior.
      replaying = true;
      allowUnload = true;
      const followedNatively = link.dispatchEvent(
        new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
          composed: true,
        }),
      );
      replaying = false;
      allowUnload = followedNatively;
      clearTimeout(resetUnload);
      if (followedNatively)
        resetUnload = setTimeout(() => {
          allowUnload = false;
        }, 1000);
    }

    window.addEventListener("beforeunload", warnBeforeUnload);
    document.addEventListener("click", warnBeforeLink, true);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      document.removeEventListener("click", warnBeforeLink, true);
      clearTimeout(resetUnload);
    };
  }, [confirm, dirty, enabled, t]);
}
