"use client";

import { cn } from "@/lib/utils";
import { Textarea } from "@/components/ui/textarea";
import { MarkdownToolbar } from "./markdown-toolbar";

export function DiscussionEditor({
  textareaRef,
  onUpdate,
  actions,
  collapsed = false,
  ...field
}: {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onUpdate: (value: string) => void;
  actions?: React.ReactNode;
  collapsed?: boolean;
} & Omit<React.ComponentProps<typeof Textarea>, "onChange" | "ref">) {
  return (
    <div className="border-input bg-background rounded-lg border">
      <Textarea
        {...field}
        ref={textareaRef}
        dir="auto"
        onChange={(event) => onUpdate(event.target.value)}
        className={cn(
          "resize-y scroll-mt-20 scroll-mb-24 border-transparent shadow-none",
          collapsed && "min-h-11 resize-none",
        )}
      />
      {!collapsed && (
        <div className="border-border flex flex-wrap items-center justify-between gap-x-2 gap-y-1 border-t p-1">
          <MarkdownToolbar
            redesigned
            textareaRef={textareaRef}
            onUpdate={onUpdate}
            disabled={field.readOnly}
          />
          {actions && <div className="ms-auto pe-1">{actions}</div>}
        </div>
      )}
    </div>
  );
}
