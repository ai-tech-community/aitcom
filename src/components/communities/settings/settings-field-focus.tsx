"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

export function SettingsFieldFocus() {
  const setting = useSearchParams().get("setting");

  useEffect(() => {
    if (!setting) return;
    const [id, fallback] = setting.split(":");
    const focusField = () => {
      const scope = document.querySelector("[data-settings-fields]");
      if (!scope) return false;
      const anchors = Array.from(
        scope.querySelectorAll<HTMLElement>("[data-settings-anchor]"),
      );
      const target = [id, fallback]
        .map((key) =>
          key
            ? (document.getElementById(key) ??
              anchors.find((anchor) => anchor.dataset.settingsAnchor === key))
            : null,
        )
        .find((element) => element && scope.contains(element));
      if (!target) return false;
      const disclosure = target.closest("details");
      if (disclosure) disclosure.open = true;
      const collapsible = target.closest<HTMLElement>(
        "[data-settings-disclosure]",
      );
      if (collapsible?.dataset.state === "closed") {
        document
          .getElementById(collapsible.dataset.settingsDisclosure ?? "")
          ?.click();
        return false;
      }
      if (!target.matches("button, input, select, textarea, a, [tabindex]"))
        target.setAttribute("tabindex", "-1");
      target.dataset.settingsFocus = "";
      target.addEventListener(
        "blur",
        () => delete target.dataset.settingsFocus,
        {
          once: true,
        },
      );
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "center", behavior: "instant" });
      return true;
    };

    if (focusField()) return;
    // The matching control may arrive after the page's data query resolves.
    const observer = new MutationObserver(() => {
      if (focusField()) observer.disconnect();
    });
    const scope = document.querySelector("[data-settings-fields]");
    if (scope)
      observer.observe(scope, {
        childList: true,
        subtree: true,
        attributeFilter: ["data-state"],
      });
    return () => observer.disconnect();
  }, [setting]);

  return null;
}
