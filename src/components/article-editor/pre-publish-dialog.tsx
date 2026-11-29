"use client";

import { useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { SectionLabel } from "@/components/ui/section-label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

import type { EditorAction } from "./types";

interface PrePublishDialogProps {
  open: boolean;
  editorial?: boolean;
  returnFocus?: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onSubmit: () => void;
  submitting: boolean;
  /** The hand-in action as the destination names it (publish, submit, mark ready). */
  submitLabel: string;
  title: string;
  subtitle: string;
  blockingChecks: string[];
  warningChecks: string[];
  outline: Array<{ tag: string; text: string }>;
  type: "article" | "tutorial";
  tags: string[];
  mediaUrl: string;
  tagInput: string;
  onTagInputChange: (value: string) => void;
  onAddTag: () => void;
  dispatch: React.Dispatch<EditorAction>;
}

const inputClass =
  "border-border bg-background w-full rounded border px-3 py-2 font-mono text-sm focus:outline-none focus:ring-1 focus:ring-primary";

export function PrePublishDialog({
  open,
  editorial,
  returnFocus,
  onClose,
  onSubmit,
  submitting,
  submitLabel,
  title,
  subtitle,
  blockingChecks,
  warningChecks,
  outline,
  type,
  tags,
  mediaUrl,
  tagInput,
  onTagInputChange,
  onAddTag,
  dispatch,
}: PrePublishDialogProps) {
  const t = useTranslations("articleEditor");
  const tMagazine = useTranslations("redesign.magazine.writer");
  const dialogTitle = useRef<HTMLHeadingElement>(null);
  const [featuredImageError, setFeaturedImageError] = useState(false);

  if (!open) return null;

  const fields = (
    <>
      {/* Readiness checks */}
      <div className="mt-6">
        {editorial ? (
          <SectionLabel as="p" bordered={false} className="mb-2">
            {t("readinessLabel")}
          </SectionLabel>
        ) : (
          <p className="mb-2 font-mono text-xs tracking-wider">
            {t("readinessLabel").toUpperCase()}
          </p>
        )}
        <div className="space-y-1.5 text-sm">
          {blockingChecks.length === 0 && warningChecks.length === 0 ? (
            <p className="text-success text-sm">{t("allBlockingClear")}</p>
          ) : (
            <>
              {blockingChecks.map((item) => (
                <div key={item} className="flex items-start gap-2">
                  <span className="text-destructive mt-0.5">✕</span>
                  <span className="text-destructive">{item}</span>
                </div>
              ))}
              {warningChecks.map((item) => (
                <div key={item} className="flex items-start gap-2">
                  <span className="text-warning mt-0.5">!</span>
                  <span className="text-warning">{item}</span>
                </div>
              ))}
            </>
          )}
        </div>
      </div>

      {/* Outline */}
      <div className="mt-5">
        {editorial ? (
          <SectionLabel as="p" bordered={false} className="mb-2">
            {t("outlineLabel")}
          </SectionLabel>
        ) : (
          <p className="mb-2 font-mono text-xs tracking-wider">
            {t("outlineLabel").toUpperCase()}
          </p>
        )}
        {outline.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("outlineEmpty")}</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {outline.map((heading) => (
              <li
                key={`${heading.tag}-${heading.text}`}
                className={`text-muted-foreground ${heading.tag === "h3" ? "ml-4" : ""}`}
              >
                <span className="font-mono text-xs">
                  {heading.tag.toUpperCase()}
                </span>{" "}
                {heading.text}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Metadata */}
      <div className="mt-5 space-y-4">
        {/* Type */}
        <div>
          <label className="text-muted-foreground mb-1 block font-mono text-xs tracking-wider">
            {t("type").toUpperCase()}
          </label>
          <select
            aria-label={editorial ? t("type") : undefined}
            value={type}
            onChange={(e) =>
              dispatch({
                type: "SET_ARTICLE_TYPE",
                payload: e.target.value as "article" | "tutorial",
              })
            }
            className={inputClass}
          >
            <option value="article">{t("article")}</option>
            <option value="tutorial">{t("tutorial")}</option>
          </select>
        </div>

        {/* Tags */}
        <div>
          <label className="text-muted-foreground mb-1 block font-mono text-xs tracking-wider">
            {t("tags").toUpperCase()}
          </label>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((tag) => (
              <span
                key={tag}
                className="border-border text-muted-foreground flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-mono text-xs"
              >
                {tag}
                <button
                  type="button"
                  onClick={() => dispatch({ type: "REMOVE_TAG", payload: tag })}
                  aria-label={
                    editorial ? tMagazine("removeTag", { tag }) : undefined
                  }
                  className={cn(
                    "hover:text-foreground ml-0.5",
                    editorial && "min-h-11 min-w-11 sm:min-h-7 sm:min-w-7",
                  )}
                >
                  &times;
                </button>
              </span>
            ))}
            <input
              type="text"
              aria-label={editorial ? t("addTag") : undefined}
              value={tagInput}
              onChange={(e) => onTagInputChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  onAddTag();
                }
              }}
              placeholder={t("addTag")}
              className="border-border bg-background focus:ring-primary rounded-full border px-2.5 py-0.5 font-mono text-xs focus:ring-1 focus:outline-none"
            />
          </div>
        </div>

        {/* Featured image */}
        <div>
          <label className="text-muted-foreground mb-1 block font-mono text-xs tracking-wider">
            {t("featuredImage").toUpperCase()}
          </label>
          <input
            type="text"
            aria-label={editorial ? t("featuredImage") : undefined}
            value={mediaUrl}
            onChange={(e) => {
              dispatch({
                type: "SET_FIELD",
                field: "mediaUrl",
                payload: e.target.value,
              });
              setFeaturedImageError(false);
            }}
            placeholder="https://..."
            className={inputClass}
          />
          {mediaUrl && !featuredImageError ? (
            <div className="border-border mt-2 overflow-hidden rounded border">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mediaUrl}
                alt={t("featuredImagePreview")}
                className="h-32 w-full object-cover"
                onError={() => setFeaturedImageError(true)}
              />
            </div>
          ) : (
            <div className="border-border mt-2 flex h-24 items-center justify-center rounded border-2 border-dashed">
              <span className="text-muted-foreground text-xs">
                {t("featuredImagePlaceholder")}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Action buttons */}
      <div
        className={cn(
          "mt-6 flex items-center justify-between",
          editorial && "flex-wrap gap-3",
        )}
      >
        <button
          type="button"
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground font-mono text-xs tracking-wider transition-colors"
        >
          {t("backToEditing")}
        </button>
        <button
          type="button"
          onClick={onSubmit}
          disabled={submitting || blockingChecks.length > 0}
          className="bg-foreground text-background hover:bg-foreground/90 rounded px-5 py-2 font-mono text-xs tracking-wider transition-colors disabled:opacity-50"
        >
          {editorial
            ? submitting
              ? t("submitting")
              : submitLabel
            : submitting
              ? t("submitting").toUpperCase()
              : submitLabel.toUpperCase()}
        </button>
      </div>
    </>
  );

  if (editorial) {
    return (
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && !submitting) onClose();
        }}
      >
        <DialogContent
          showCloseButton={false}
          className="block max-h-[calc(100dvh-2rem)] overflow-y-auto motion-reduce:animate-none [&_button]:min-h-11 [&_button]:font-sans [&_button]:tracking-normal [&_input]:min-h-11 [&_input]:font-sans [&_select]:min-h-11 [&_select]:font-sans"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            dialogTitle.current?.focus();
          }}
          onCloseAutoFocus={(event) => {
            if (returnFocus?.current) {
              event.preventDefault();
              returnFocus.current.focus();
            }
          }}
        >
          <DialogHeader className="text-left">
            <DialogTitle ref={dialogTitle} tabIndex={-1}>
              {title}
            </DialogTitle>
            <DialogDescription>{subtitle}</DialogDescription>
          </DialogHeader>
          {fields}
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm"
      onClick={onClose}
      onKeyDown={(e) => {
        if (e.key === "Escape") onClose();
      }}
    >
      <div
        className="bg-card border-border mx-4 max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg border p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-muted-foreground mt-1 text-sm">{subtitle}</p>
        {fields}
      </div>
    </div>
  );
}
