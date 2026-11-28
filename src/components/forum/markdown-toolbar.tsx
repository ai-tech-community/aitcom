"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Bold, Code, Italic, Link2, List, ListOrdered } from "lucide-react";

type Props = {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onUpdate: (value: string) => void;
  redesigned?: boolean;
  disabled?: boolean;
};

function insertMarkdown(
  textarea: HTMLTextAreaElement,
  before: string,
  after: string,
  onUpdate: (value: string) => void,
  placeholder = "text",
) {
  const start = textarea.selectionStart;
  const end = textarea.selectionEnd;
  const text = textarea.value;
  const selected = text.substring(start, end);
  const replacement = `${before}${selected || placeholder}${after}`;
  const newText = text.substring(0, start) + replacement + text.substring(end);
  onUpdate(newText);
  // Set cursor position after React re-renders
  setTimeout(() => {
    textarea.focus();
    textarea.setSelectionRange(
      start + before.length,
      start + before.length + (selected || placeholder).length,
    );
  }, 0);
}

const buttons = [
  { icon: Bold, before: "**", after: "**", title: "Bold", key: "bold" },
  { icon: Italic, before: "_", after: "_", title: "Italic", key: "italic" },
  { icon: Code, before: "`", after: "`", title: "Code", key: "code" },
  { icon: Link2, before: "[", after: "](url)", title: "Link", key: "link" },
  {
    icon: List,
    before: "- ",
    after: "",
    title: "Bullet list",
    key: "bulletList",
  },
  {
    icon: ListOrdered,
    before: "1. ",
    after: "",
    title: "Numbered list",
    key: "numberedList",
  },
] as const;

export function MarkdownToolbar({
  textareaRef,
  onUpdate,
  redesigned,
  disabled,
}: Props) {
  const t = useTranslations("redesign.discussions");
  if (redesigned) {
    return (
      <div role="group" aria-label={t("formatting")} className="flex flex-wrap">
        {buttons.map((button) => (
          <Button
            key={button.key}
            type="button"
            variant="ghost"
            size="icon"
            className="text-muted-foreground size-11 motion-reduce:transition-none sm:size-9"
            title={t(button.key)}
            aria-label={t(button.key)}
            disabled={disabled}
            onClick={() => {
              if (textareaRef.current) {
                insertMarkdown(
                  textareaRef.current,
                  button.before,
                  button.after,
                  onUpdate,
                  t("formatExample"),
                );
              }
            }}
          >
            <button.icon aria-hidden="true" />
          </Button>
        ))}
      </div>
    );
  }

  return (
    <div className="border-border bg-muted flex gap-0.5 rounded-t-md border border-b-0 px-1 py-1">
      {buttons.map((btn) => (
        <button
          key={btn.title}
          type="button"
          title={btn.title}
          onClick={() => {
            if (textareaRef.current) {
              insertMarkdown(
                textareaRef.current,
                btn.before,
                btn.after,
                onUpdate,
              );
            }
          }}
          className="text-muted-foreground hover:bg-accent hover:text-foreground rounded p-1 transition-colors"
        >
          <btn.icon className="h-3.5 w-3.5" />
        </button>
      ))}
    </div>
  );
}
