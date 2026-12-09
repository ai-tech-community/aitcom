"use client";

import { useTranslations } from "next-intl";
import { Bold, Italic, Link2, List, ListOrdered } from "lucide-react";

import {
  ToolbarButton,
  ToolbarSeparator,
} from "@/components/composer/toolbar-button";
import { insertLink, toggleList, toggleWrap } from "@/lib/post-format";

import type { usePostText } from "./use-post-text";

/**
 * Bold, italic, link and list buttons for the post editor and the message
 * composer. They write the light formatting into the text (**bold**,
 * _italic_, [label](address), "- " and "1. "), so the post reads the same
 * anywhere; Ctrl/Cmd+B and +I do the same (Cmd+K stays search).
 */
export function FormatButtons({
  text,
  disabled,
  separated = true,
}: {
  text: Pick<ReturnType<typeof usePostText>, "format">;
  disabled?: boolean;
  /** A separator before the buttons, when they follow other tools. */
  separated?: boolean;
}) {
  const t = useTranslations("communities.feed.editor");
  return (
    <>
      {separated ? <ToolbarSeparator /> : null}
      <ToolbarButton
        label={t("bold")}
        icon={<Bold aria-hidden="true" className="size-4" />}
        aria-keyshortcuts="Control+B Meta+B"
        shortcut="Ctrl+B"
        disabled={disabled}
        onClick={() => text.format((v, s, e) => toggleWrap(v, s, e, "**"))}
      />
      <ToolbarButton
        label={t("italic")}
        icon={<Italic aria-hidden="true" className="size-4" />}
        aria-keyshortcuts="Control+I Meta+I"
        shortcut="Ctrl+I"
        disabled={disabled}
        onClick={() => text.format((v, s, e) => toggleWrap(v, s, e, "_"))}
      />
      <ToolbarButton
        label={t("link")}
        icon={<Link2 aria-hidden="true" className="size-4" />}
        disabled={disabled}
        onClick={() => text.format(insertLink)}
      />
      <ToolbarButton
        label={t("bulletList")}
        icon={<List aria-hidden="true" className="size-4" />}
        disabled={disabled}
        onClick={() => text.format((v, s, e) => toggleList(v, s, e, "bullets"))}
      />
      <ToolbarButton
        label={t("numberedList")}
        icon={<ListOrdered aria-hidden="true" className="size-4" />}
        disabled={disabled}
        onClick={() => text.format((v, s, e) => toggleList(v, s, e, "numbers"))}
      />
    </>
  );
}
