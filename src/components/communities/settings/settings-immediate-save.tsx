"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Save = () => Promise<unknown>;
type Status =
  | { type: "idle" | "pending" | "saved" }
  | { type: "error"; retry: Save };

export function useSettingsImmediateSave() {
  const [status, setStatus] = useState<Status>({ type: "idle" });
  const active = useRef(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);

  async function save(action: Save) {
    if (active.current) return;
    active.current = true;
    clearTimeout(timeout.current);
    setStatus({ type: "pending" });
    try {
      await action();
      setStatus({ type: "saved" });
      timeout.current = setTimeout(() => setStatus({ type: "idle" }), 3000);
    } catch {
      setStatus({ type: "error", retry: action });
    } finally {
      active.current = false;
    }
  }

  return { status, save, pending: status.type === "pending" };
}

export function SettingsImmediateSaveStatus({
  feedback,
  className,
  disabled,
}: {
  feedback: ReturnType<typeof useSettingsImmediateSave>;
  className?: string;
  disabled?: boolean;
}) {
  const general = useTranslations("redesign.adminSettings.general");
  const t = useTranslations("redesign.adminSettings.save");
  const { status, save } = feedback;
  return (
    <div
      className={cn("flex min-h-11 flex-wrap items-center gap-x-3", className)}
    >
      <p
        role="status"
        className={
          status.type === "error"
            ? "text-destructive text-sm"
            : "text-muted-foreground text-sm"
        }
      >
        {status.type === "pending" && general("saving")}
        {status.type === "saved" && t("done")}
        {status.type === "error" && t("failed")}
      </p>
      {status.type === "error" && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={disabled}
          onClick={() => void save(status.retry)}
        >
          {t("retry")}
        </Button>
      )}
    </div>
  );
}
