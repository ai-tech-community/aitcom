"use client";

import { useId } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export function DiscussionEditForm({
  title,
  content,
  onTitleChange,
  onContentChange,
  onSave,
  onCancel,
  pending,
}: {
  title?: string;
  content: string;
  onTitleChange?: (title: string) => void;
  onContentChange: (content: string) => void;
  onSave: () => void;
  onCancel: () => void;
  pending: boolean;
}) {
  const t = useTranslations("forum");
  const td = useTranslations("redesign.discussions");
  const id = useId();
  const canSave =
    !pending &&
    content.trim().length > 0 &&
    (title === undefined || title.trim().length >= 3);
  return (
    <form
      className="space-y-3"
      aria-busy={pending}
      onSubmit={(event) => {
        event.preventDefault();
        if (canSave) onSave();
      }}
    >
      {title !== undefined && (
        <div className="space-y-2">
          <Label htmlFor={`${id}-title`}>{t("titleLabel")}</Label>
          <Input
            id={`${id}-title`}
            value={title}
            onChange={(event) => onTitleChange?.(event.target.value)}
            className="min-h-11 shadow-none"
            minLength={3}
            maxLength={255}
            readOnly={pending}
            required
            dir="auto"
            autoFocus
          />
        </div>
      )}
      <div className="space-y-2">
        <Label htmlFor={id}>{t("contentLabel")}</Label>
        <Textarea
          id={id}
          value={content}
          onChange={(event) => onContentChange(event.target.value)}
          rows={3}
          maxLength={10000}
          className="resize-y shadow-none"
          dir="auto"
          autoFocus={title === undefined}
          readOnly={pending}
          required
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          variant="ink"
          disabled={!canSave}
          className="min-h-11 motion-reduce:transition-none"
        >
          {pending ? td("saving") : t("save")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          onClick={onCancel}
          className="min-h-11"
          disabled={pending}
        >
          {t("cancel")}
        </Button>
      </div>
    </form>
  );
}
