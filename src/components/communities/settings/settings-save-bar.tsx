"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function useSettingsSaveFeedback() {
  const [saved, setSaved] = useState(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);

  function markSaved() {
    clearTimeout(timeout.current);
    setSaved(true);
    timeout.current = setTimeout(() => setSaved(false), 3000);
  }

  return { saved, markSaved };
}

export function SettingsSaveBar({
  dirty,
  pending = false,
  saved = false,
  error,
  disabled = false,
  saveDisabled = false,
  label,
  hideCleanAction = false,
  onSave,
  onDiscard,
  className,
}: {
  dirty: boolean;
  pending?: boolean;
  saved?: boolean;
  error?: boolean | string;
  disabled?: boolean;
  saveDisabled?: boolean;
  label?: string;
  hideCleanAction?: boolean;
  onSave?: () => void;
  onDiscard: () => void;
  className?: string;
}) {
  const status = useTranslations("redesign.adminSettings.general");
  const t = useTranslations("redesign.adminSettings.save");
  return (
    <div
      className={cn(
        "border-border bg-background flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t py-3",
        className,
      )}
    >
      <div role="status" className="text-muted-foreground text-sm">
        {pending
          ? status("saving")
          : dirty
            ? status("dirty")
            : saved
              ? t("done")
              : null}
        {error && (
          <p className="text-destructive">
            {typeof error === "string" ? error : status("error")}
          </p>
        )}
      </div>
      <div className="ms-auto flex flex-wrap items-center gap-2">
        {dirty && (
          <Button
            type="button"
            variant="ghost"
            onClick={onDiscard}
            disabled={pending || disabled}
          >
            {t("discard")}
          </Button>
        )}
        {(!hideCleanAction || dirty) && (
          <Button
            type={onSave ? "button" : "submit"}
            onClick={onSave}
            disabled={!dirty || pending || disabled || saveDisabled}
          >
            {label ?? t("action")}
          </Button>
        )}
      </div>
    </div>
  );
}
