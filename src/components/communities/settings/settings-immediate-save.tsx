"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Change<T> = { value: T; run: () => Promise<unknown> };
type Status<T> =
  | { type: "idle" | "saved" }
  | { type: "pending" | "error"; change: Change<T> };

export function useSettingsImmediateSave<T>() {
  const [status, setStatus] = useState<Status<T>>({ type: "idle" });
  const active = useRef(false);
  const timeout = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timeout.current), []);

  async function save(change: Change<T>) {
    if (active.current) return;
    active.current = true;
    clearTimeout(timeout.current);
    setStatus({ type: "pending", change });
    try {
      await change.run();
      setStatus({ type: "saved" });
      timeout.current = setTimeout(() => setStatus({ type: "idle" }), 3000);
    } catch {
      setStatus({ type: "error", change });
    } finally {
      active.current = false;
    }
  }

  return {
    status: status.type,
    save,
    pending: status.type === "pending",
    optimistic: status.type === "pending" ? status.change.value : undefined,
    retry: status.type === "error" ? () => save(status.change) : undefined,
  };
}

export function SettingsImmediateSaveStatus({
  feedback,
  className,
  disabled,
}: {
  feedback: Pick<
    ReturnType<typeof useSettingsImmediateSave>,
    "status" | "retry"
  >;
  className?: string;
  disabled?: boolean;
}) {
  const general = useTranslations("redesign.adminSettings.general");
  const t = useTranslations("redesign.adminSettings.save");
  const { status, retry } = feedback;
  return (
    <div
      className={cn("flex min-h-11 flex-wrap items-center gap-x-3", className)}
    >
      <p
        role="status"
        className={
          status === "error"
            ? "text-destructive text-sm"
            : "text-muted-foreground text-sm"
        }
      >
        {status === "pending" && general("saving")}
        {status === "saved" && t("done")}
        {status === "error" && t("failed")}
      </p>
      {retry && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          className="min-h-11 lg:min-h-0"
          disabled={disabled}
          onClick={() => void retry()}
        >
          {t("retry")}
        </Button>
      )}
    </div>
  );
}
