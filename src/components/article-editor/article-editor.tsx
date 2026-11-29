"use client";

import {
  useState,
  useCallback,
  useMemo,
  useEffect,
  useRef,
  useId,
  useReducer,
  type ComponentProps,
} from "react";
import { ImagePlus, Video } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import {
  articleReadiness,
  type ArticleBlockingCode,
  type ArticleWarningCode,
} from "@/lib/articles/readiness";
import { Button } from "@/components/ui/button";
import { useHubExtras } from "@/components/hub-extras/hub-extras-frame";
import { SectionLabel } from "@/components/ui/section-label";
import { api } from "@/trpc/react";
import { useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import {
  $createParagraphNode,
  $createTextNode,
  $getSelection,
  $isRangeSelection,
  type EditorState,
  type LexicalEditor,
} from "@payloadcms/richtext-lexical/lexical";
import { LexicalComposer } from "@payloadcms/richtext-lexical/lexical/react/LexicalComposer";
import { RichTextPlugin } from "@payloadcms/richtext-lexical/lexical/react/LexicalRichTextPlugin";
import { ContentEditable } from "@payloadcms/richtext-lexical/lexical/react/LexicalContentEditable";
import { HistoryPlugin } from "@payloadcms/richtext-lexical/lexical/react/LexicalHistoryPlugin";
import { OnChangePlugin } from "@payloadcms/richtext-lexical/lexical/react/LexicalOnChangePlugin";
import { ListPlugin } from "@payloadcms/richtext-lexical/lexical/react/LexicalListPlugin";
import { useLexicalComposerContext } from "@payloadcms/richtext-lexical/lexical/react/LexicalComposerContext";
import { LexicalErrorBoundary } from "@payloadcms/richtext-lexical/lexical/react/LexicalErrorBoundary";
import {
  HeadingNode,
  QuoteNode,
  $createHeadingNode,
  $createQuoteNode,
} from "@payloadcms/richtext-lexical/lexical/rich-text";
import {
  ListNode,
  ListItemNode,
  INSERT_UNORDERED_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_CHECK_LIST_COMMAND,
} from "@payloadcms/richtext-lexical/lexical/list";
import {
  LinkNode,
  AutoLinkNode,
} from "@payloadcms/richtext-lexical/lexical/link";
import { $setBlocksType } from "@payloadcms/richtext-lexical/lexical/selection";
import {
  HorizontalRuleNode,
  INSERT_HORIZONTAL_RULE_COMMAND,
} from "@payloadcms/richtext-lexical/lexical/react/LexicalHorizontalRuleNode";
import { HorizontalRulePlugin } from "@payloadcms/richtext-lexical/lexical/react/LexicalHorizontalRulePlugin";
import { CheckListPlugin } from "@payloadcms/richtext-lexical/lexical/react/LexicalCheckListPlugin";
import { LinkPlugin } from "@payloadcms/richtext-lexical/lexical/react/LexicalLinkPlugin";

import { $insertVideoBlock } from "./article-paste";
import { ArticlePastePlugin } from "./article-paste-plugin";
import { CodeBlockNode, $createCodeBlockNode } from "./nodes/code-block-node";
import { ImageNode, $createImageNode } from "./nodes/image-node";
import { VideoNode } from "./nodes/video-node";
import {
  $createEditorialBlock,
  CaptionedImageNode,
  GalleryNode,
  isEditorialSlash,
  PullQuoteNode,
  SpreadNode,
} from "./nodes/editorial-nodes";
import { $createAdmonitionNode, AdmonitionNode } from "./nodes/admonition-node";
import { $insertTopLevel } from "./insert-top-level";
import { httpsImageUrl } from "@/lib/articles/markdown-image";
import { renderLexicalDocument } from "@/lib/lexical-view";
import type {
  ArticleEditorProps,
  SaveState,
  SlashGroup,
  SlashCommand,
} from "./types";
import { emptySlashGroups } from "./types";
import { editorReducer, slashMenuReducer } from "./reducers";
import {
  extractPlainText,
  filterSlashCommands,
  generateSlug,
  preprocessEditorState,
  postprocessEditorState,
} from "./utils";
import { SlashCommandMenu } from "./slash-command-menu";
import { FloatingToolbar } from "./floating-toolbar";
import { BlockHandles } from "./block-handles";
import { PrePublishDialog } from "./pre-publish-dialog";
import { destinationBehaviour, type ArticleDestination } from "./destination";

const BLOG_DESTINATION: ArticleDestination = { kind: "blog" };

function blockingMessageKey(code: ArticleBlockingCode) {
  switch (code) {
    case "missing_title":
      return "checkMissingTitle" as const;
    case "missing_content":
      return "checkMissingContent" as const;
    case "missing_h2":
      return "checkMissingH2" as const;
    case "missing_intro":
      return "checkMissingIntro" as const;
    case "missing_image_alt":
      return "checkMissingImageAlt" as const;
    default: {
      const unreachable: never = code;
      return unreachable;
    }
  }
}

function warningMessageKey(code: ArticleWarningCode) {
  switch (code) {
    case "tutorial_no_code":
      return "checkTutorialNoCode" as const;
    case "mermaid":
      return "checkMermaidLikelyInvalid" as const;
    case "too_short":
      return "checkTooShort" as const;
  }
}

function EditorBridge({
  onReady,
}: {
  onReady: (editor: LexicalEditor) => void;
}) {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    onReady(editor);
  }, [editor, onReady]);

  return null;
}

function EditorToolbarButton({
  redesigned,
  variant,
  ...props
}: ComponentProps<"button"> & {
  redesigned: boolean;
  variant: "ghost" | "outline" | "default";
}) {
  if (redesigned) return <Button {...props} variant={variant} />;
  return (
    <button
      {...props}
      className={cn(
        variant === "default"
          ? "bg-foreground text-background hover:bg-foreground/90 rounded px-4 py-1.5 font-mono text-xs tracking-wider transition-colors"
          : "border-border hover:bg-accent rounded border px-3 py-1.5 font-mono text-xs tracking-wider transition-colors",
        props.disabled !== undefined && "disabled:opacity-40",
      )}
    />
  );
}

export function ArticleEditor({
  initialData,
  isTrustedAuthor,
  previewHeadingLevel = 1,
  destination = BLOG_DESTINATION,
  appearance,
}: ArticleEditorProps) {
  const t = useTranslations("articleEditor");
  const copy = useTranslations("redesign.hubExtras.blog");
  const redesigned = useHubExtras() && destination.kind === "blog";
  const format = useFormatter();
  const tErrors = useTranslations("magazineEditor.errors");
  const tMagazine = useTranslations("redesign.magazine.writer");
  const editorial = appearance === "magazine-editorial";
  const router = useRouter();
  const handInButton = useRef<HTMLButtonElement>(null);
  // Every difference between the blog and a magazine comes from here.
  const behaviour = useMemo(
    () => destinationBehaviour(destination),
    [destination],
  );
  const publishesDirectly = behaviour.showTrustedPublish && isTrustedAuthor;
  const submitLabel = publishesDirectly
    ? t("publish")
    : redesigned
      ? copy("submit")
      : t(behaviour.submitLabelKey);

  const [state, dispatch] = useReducer(editorReducer, {
    title: initialData?.title ?? "",
    type: initialData?.type ?? "article",
    tags: initialData?.tags?.map((tagObj) => tagObj.tag) ?? [],
    mediaUrl: initialData?.mediaUrl ?? "",
    editorState: initialData?.content ?? null,
    saving: false,
    submitting: false,
    saveState: "idle" as SaveState,
    lastSavedAt: null,
    articleId: initialData?.id ?? null,
  });

  const {
    title,
    type,
    tags,
    mediaUrl,
    editorState,
    saving,
    submitting,
    saveState,
    lastSavedAt,
    articleId,
  } = state;

  const [slash, slashDispatch] = useReducer(slashMenuReducer, {
    open: false,
    query: "",
    activeIndex: 0,
  });

  const [tagInput, setTagInput] = useState("");
  const [message, setMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);
  const [publishDialogOpen, setPublishDialogOpen] = useState(false);
  const [editorRef, setEditorRef] = useState<LexicalEditor | null>(null);
  const [editorAnchor, setEditorAnchor] = useState<HTMLDivElement | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const imageFormId = useId();
  const imageTrigger = useRef<HTMLButtonElement>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const [imageFormOpen, setImageFormOpen] = useState(false);
  const [imageUrlInput, setImageUrlInput] = useState("");
  const [imageAltInput, setImageAltInput] = useState("");
  const [imageUrlError, setImageUrlError] = useState(false);

  const autosaveTimer = useRef<NodeJS.Timeout | null>(null);
  const serializeTimer = useRef<NodeJS.Timeout | null>(null);
  const messageTimer = useRef<NodeJS.Timeout | null>(null);
  const initialized = useRef(false);
  // Lexical reports the loaded document once. That echo is not an edit, so
  // opening an article does not write the normalized body back.
  const skipLoadEcho = useRef(initialData?.id != null);
  const bodyTouched = useRef(false);
  const initialDataRef = useRef(initialData);
  initialDataRef.current = initialData;
  const savingRef = useRef(false);
  const submittingRef = useRef(false);
  savingRef.current = saving;
  submittingRef.current = submitting;

  const createMutation = api.articles.create.useMutation();
  const updateMutation = api.articles.update.useMutation();
  const utils = api.useUtils();
  const submitMutation = api.articles.submit.useMutation();

  const initialConfig = useMemo(
    () => ({
      namespace: "ArticleEditor",
      theme: {
        paragraph: "mb-2 leading-relaxed",
        heading: {
          h2: "mt-6 mb-3 text-2xl font-semibold tracking-tight",
          h3: "mt-4 mb-2 text-xl font-semibold",
        },
        list: {
          ul: "mb-4 pl-6 list-disc",
          ol: "mb-4 pl-6 list-decimal",
          listitem: "mb-1",
        },
        quote:
          "border-l-4 border-primary/40 pl-4 italic text-muted-foreground my-4",
        text: {
          bold: "font-semibold",
          italic: "italic",
          code: "bg-muted rounded px-1 py-0.5 font-mono text-sm",
          underline: "underline",
          strikethrough: "line-through",
        },
        link: "text-primary underline underline-offset-4 hover:opacity-80",
      },
      nodes: [
        HeadingNode,
        QuoteNode,
        ListNode,
        ListItemNode,
        LinkNode,
        AutoLinkNode,
        HorizontalRuleNode,
        CodeBlockNode,
        ImageNode,
        VideoNode,
        AdmonitionNode,
        PullQuoteNode,
        CaptionedImageNode,
        GalleryNode,
        SpreadNode,
      ],
      editorState: initialData?.content
        ? preprocessEditorState(initialData.content)
        : undefined,
      onError: (error: Error) => console.error("[ArticleEditor]", error),
    }),
    [initialData?.content],
  );

  const showMessage = useCallback(
    (text: string, msgType: "success" | "error") => {
      setMessage({ text, type: msgType });
      if (messageTimer.current) clearTimeout(messageTimer.current);
      messageTimer.current = setTimeout(() => setMessage(null), 3500);
    },
    [],
  );

  /** A failed call as the writer reads it; `fallback` when it says nothing. */
  const errorText = useCallback(
    (err: unknown, fallback: string) => {
      const key = behaviour.errorKey(err);
      if (key !== null) return tErrors(key);
      return err instanceof Error ? err.message : fallback;
    },
    [behaviour, tErrors],
  );

  const saveDraftInternal = useCallback(
    async (showToast: boolean) => {
      if (!title.trim() || !editorState) {
        if (showToast) showMessage(t("titleContentRequired"), "error");
        return null;
      }

      if (mediaUrl) {
        try {
          const parsed = new URL(mediaUrl);
          if (!["http:", "https:"].includes(parsed.protocol)) {
            if (showToast) showMessage(t("invalidMediaUrl"), "error");
            return null;
          }
        } catch {
          if (showToast) showMessage(t("invalidMediaUrl"), "error");
          return null;
        }
      }

      dispatch({ type: "SAVE_START" });

      try {
        if (articleId) {
          await updateMutation.mutateAsync({
            id: articleId,
            title,
            content: editorState,
            type,
            tags: tags.map((tag) => ({ tag })),
            mediaUrl: mediaUrl || null,
          });

          const time = new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          });
          dispatch({ type: "SAVE_SUCCESS", payload: { articleId, time } });
          if (showToast) showMessage(t("savedDraft"), "success");
          return articleId;
        }

        const created = await createMutation.mutateAsync({
          title,
          slug: generateSlug(title),
          content: editorState,
          type,
          tags: tags.map((tag) => ({ tag })),
          mediaUrl: mediaUrl || undefined,
          ...behaviour.createExtras,
        });

        const createdId = Number(created.id);
        const createdSlug = (created as { slug?: string }).slug;
        const time = new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        });
        dispatch({
          type: "SAVE_SUCCESS",
          payload: { articleId: createdId, time },
        });
        if (showToast) showMessage(t("draftCreated"), "success");

        // Update URL so refresh loads the saved article instead of a blank editor.
        // Use replaceState (not router.replace) to avoid soft navigation remount.
        if (!initialData?.id && createdSlug) {
          const currentPath = window.location.pathname;
          const locale = currentPath.split("/")[1]; // e.g. "en" or "nl"
          window.history.replaceState(
            null,
            "",
            `/${locale}${behaviour.editPath(createdSlug)}`,
          );
        }

        return createdId;
      } catch (err) {
        dispatch({ type: "SAVE_ERROR" });
        if (showToast) showMessage(errorText(err, t("failedToSave")), "error");
        return null;
      } finally {
        dispatch({ type: "SAVE_END" });
      }
    },
    [
      articleId,
      behaviour,
      createMutation,
      editorState,
      errorText,
      initialData?.id,
      mediaUrl,
      showMessage,
      t,
      tags,
      title,
      type,
      updateMutation,
    ],
  );

  const saveDraftRef = useRef(saveDraftInternal);
  saveDraftRef.current = saveDraftInternal;

  // --- Derived data ---

  const plainText = useMemo(() => {
    if (!editorState) return "";
    const nodes =
      (editorState as { root?: { children?: unknown[] } }).root?.children ?? [];
    return extractPlainText(nodes);
  }, [editorState]);

  const wordCount = useMemo(() => {
    if (!plainText.trim()) return 0;
    return plainText.trim().split(/\s+/).length;
  }, [plainText]);

  const readingMinutes = useMemo(() => {
    if (wordCount === 0) return 0;
    return Math.max(1, Math.ceil(wordCount / 220));
  }, [wordCount]);

  const readiness = useMemo(
    () => articleReadiness({ title, content: editorState, type }),
    [editorState, title, type],
  );
  const outline = readiness.outline;
  const blockingChecks = readiness.blocking.map((code) =>
    t(blockingMessageKey(code)),
  );
  const warningChecks = readiness.warnings.map((code) =>
    t(warningMessageKey(code)),
  );

  // --- Handlers ---

  const handleSubmit = useCallback(async () => {
    if (blockingChecks.length > 0) return;

    dispatch({ type: "SUBMIT_START" });
    if (autosaveTimer.current) {
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = null;
    }
    try {
      const id = await saveDraftInternal(true);
      if (id === null) return;

      await submitMutation.mutateAsync({ id });
      if (behaviour.communitySlug) {
        const magazineSlug = behaviour.communitySlug;
        void utils.magazines.pickerCandidates.invalidate({
          slug: magazineSlug,
        });
        void utils.magazines.availableArticles.invalidate({
          slug: magazineSlug,
        });
        void utils.magazines.myDraftArticles.invalidate({
          slug: magazineSlug,
        });
        void utils.magazines.myMagazineArticles.invalidate({
          slug: magazineSlug,
        });
      }
      setPublishDialogOpen(false);
      showMessage(
        publishesDirectly ? t("publishedSuccess") : t(behaviour.submittedKey),
        "success",
      );
      setTimeout(() => router.push(behaviour.afterSubmitHref), 1400);
    } catch (err) {
      showMessage(errorText(err, t("failedToSubmit")), "error");
    } finally {
      dispatch({ type: "SUBMIT_END" });
    }
  }, [
    behaviour,
    blockingChecks,
    errorText,
    publishesDirectly,
    router,
    saveDraftInternal,
    showMessage,
    submitMutation,
    t,
    utils,
  ]);

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      return;
    }

    if (
      !title.trim() ||
      !editorState ||
      submittingRef.current ||
      savingRef.current
    )
      return;
    const loaded = initialDataRef.current;
    const metaDirty =
      title !== (loaded?.title ?? "") ||
      mediaUrl !== (loaded?.mediaUrl ?? "") ||
      type !== (loaded?.type ?? "article") ||
      tags.join("\0") !== (loaded?.tags ?? []).map((tag) => tag.tag).join("\0");
    if (!bodyTouched.current && !metaDirty) return;
    dispatch({ type: "MARK_UNSAVED" });
    if (autosaveTimer.current) clearTimeout(autosaveTimer.current);

    autosaveTimer.current = setTimeout(() => {
      void saveDraftRef.current(false);
    }, 1200);

    return () => {
      if (autosaveTimer.current) clearTimeout(autosaveTimer.current);
    };
  }, [editorState, mediaUrl, tags, title, type]);

  const addTag = useCallback(() => {
    const trimmed = tagInput.trim();
    if (!trimmed || tags.includes(trimmed) || tags.length >= 10) {
      setTagInput("");
      return;
    }
    dispatch({ type: "ADD_TAG", payload: trimmed });
    setTagInput("");
  }, [tagInput, tags]);

  const handleEditorChange = useCallback((edState: EditorState) => {
    if (skipLoadEcho.current) skipLoadEcho.current = false;
    else bodyTouched.current = true;
    if (serializeTimer.current) clearTimeout(serializeTimer.current);
    serializeTimer.current = setTimeout(() => {
      dispatch({
        type: "SET_EDITOR_STATE",
        payload: postprocessEditorState(edState.toJSON()),
      });
    }, 150);
  }, []);

  const insertParagraphText = useCallback(
    (editor: LexicalEditor, text: string) => {
      editor.update(() => {
        const selection = $getSelection();
        if (!$isRangeSelection(selection)) return;

        $insertTopLevel(
          text.split("\n").map((line) => {
            const p = $createParagraphNode();
            if (line.length > 0) p.append($createTextNode(line));
            return p;
          }),
        );
      });
    },
    [],
  );

  const executeSlashCommand = useCallback(
    (id: string) => {
      if (!editorRef) return;

      if (isEditorialSlash(id)) {
        editorRef.update(() => {
          const block = $createEditorialBlock(id);
          if (block) $insertTopLevel([block]);
        });
        slashDispatch({ type: "CLOSE" });
        return;
      }

      if (id === "h2" || id === "h3") {
        editorRef.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection))
            $setBlocksType(selection, () => $createHeadingNode(id));
        });
        slashDispatch({ type: "CLOSE" });
        return;
      }

      if (id === "paragraph") {
        editorRef.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection))
            $setBlocksType(selection, () => $createParagraphNode());
        });
        slashDispatch({ type: "CLOSE" });
        return;
      }

      if (id === "quote") {
        editorRef.update(() => {
          const selection = $getSelection();
          if ($isRangeSelection(selection))
            $setBlocksType(selection, () => $createQuoteNode());
        });
        slashDispatch({ type: "CLOSE" });
        return;
      }

      if (id === "ul")
        editorRef.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined);
      if (id === "ol")
        editorRef.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined);
      if (id === "check")
        editorRef.dispatchCommand(INSERT_CHECK_LIST_COMMAND, undefined);
      if (id === "divider") {
        editorRef.dispatchCommand(INSERT_HORIZONTAL_RULE_COMMAND, undefined);
        slashDispatch({ type: "CLOSE" });
        return;
      }
      if (id === "code") {
        editorRef.update(() => {
          $insertTopLevel([$createCodeBlockNode("", "typescript")]);
        });
        slashDispatch({ type: "CLOSE" });
        return;
      }
      if (id === "image") {
        editorRef.update(() => {
          $insertTopLevel([$createImageNode("", "")]);
        });
        slashDispatch({ type: "CLOSE" });
        return;
      }
      if (id === "video") {
        editorRef.focus();
        editorRef.update(() => {
          $insertVideoBlock("");
        });
        slashDispatch({ type: "CLOSE" });
        return;
      }
      if (id === "admonition-info") {
        editorRef.update(() => {
          const body = $createParagraphNode();
          body.append(
            $createTextNode("Explain the context and expected behavior."),
          );
          $insertTopLevel([$createAdmonitionNode("INFO"), body]);
        });
      }
      if (id === "admonition-warning") {
        editorRef.update(() => {
          const body = $createParagraphNode();
          body.append(
            $createTextNode("Describe risk, impact, and mitigation steps."),
          );
          $insertTopLevel([$createAdmonitionNode("WARNING"), body]);
        });
      }
      if (id === "admonition-success") {
        editorRef.update(() => {
          const body = $createParagraphNode();
          body.append(
            $createTextNode(
              "Explain what success looks like and why it works.",
            ),
          );
          $insertTopLevel([$createAdmonitionNode("SUCCESS"), body]);
        });
      }
      if (id === "mermaid")
        insertParagraphText(
          editorRef,
          "[MERMAID] graph TD; A[Start] --> B[End]",
        );
      if (id === "tabs") {
        insertParagraphText(
          editorRef,
          "[TABS]\n[Tab: API]\n```ts\nfetch('/api/example')\n```\n[Tab: cURL]\n```bash\ncurl https://example.com/api/example\n```",
        );
      }

      slashDispatch({ type: "CLOSE" });
    },
    [editorRef, insertParagraphText],
  );

  const insertImage = useCallback(() => {
    const url = httpsImageUrl(imageUrlInput);
    if (!url || !editorRef) {
      setImageUrlError(true);
      return;
    }
    editorRef.focus();
    editorRef.update(() => {
      $insertTopLevel([$createImageNode(url, imageAltInput.trim())]);
    });
    setImageFormOpen(false);
    setImageUrlInput("");
    setImageAltInput("");
    setImageUrlError(false);
  }, [editorRef, imageAltInput, imageUrlInput]);

  const filteredSlashCommands = useMemo(
    () => filterSlashCommands(slash.query),
    [slash.query],
  );

  const handleEditorKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (!slash.open) {
        if (event.key === "/" && editorRef) {
          let shouldOpen = false;
          editorRef.getEditorState().read(() => {
            const selection = $getSelection();
            if ($isRangeSelection(selection)) {
              const node = selection.anchor.getNode();
              const topElement = node.getTopLevelElement();
              if (topElement?.getTextContentSize() === 0) {
                shouldOpen = true;
              }
            }
          });
          if (shouldOpen) {
            event.preventDefault();
            slashDispatch({ type: "OPEN" });
          }
        }
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        slashDispatch({ type: "CLOSE" });
        return;
      }

      if (event.key === "ArrowDown") {
        event.preventDefault();
        slashDispatch({
          type: "MOVE_DOWN",
          payload: filteredSlashCommands.length,
        });
        return;
      }

      if (event.key === "ArrowUp") {
        event.preventDefault();
        slashDispatch({
          type: "MOVE_UP",
          payload: filteredSlashCommands.length,
        });
        return;
      }

      if (event.key === "Enter") {
        event.preventDefault();
        const active = filteredSlashCommands[slash.activeIndex];
        if (active) executeSlashCommand(active.id);
        return;
      }

      if (event.key === "Backspace") {
        event.preventDefault();
        slashDispatch({ type: "BACKSPACE_QUERY" });
        return;
      }

      if (event.key.length === 1 && /[\w\- ]/.test(event.key)) {
        event.preventDefault();
        slashDispatch({ type: "APPEND_QUERY", payload: event.key });
      }
    },
    [
      editorRef,
      executeSlashCommand,
      filteredSlashCommands,
      slash.activeIndex,
      slash.open,
    ],
  );

  const groupedCommands = useMemo(() => {
    return filteredSlashCommands.reduce<Record<SlashGroup, SlashCommand[]>>(
      (acc, command) => {
        acc[command.group].push(command);
        return acc;
      },
      emptySlashGroups(),
    );
  }, [filteredSlashCommands]);

  const savedAt =
    lastSavedAt ??
    (redesigned && initialData?.updatedAt
      ? format.dateTime(new Date(initialData.updatedAt), {
          hour: "numeric",
          minute: "2-digit",
        })
      : null);
  let saveStateLabel = t("saveStateIdle");
  if (saveState === "error") {
    saveStateLabel = t("saveStateError");
  } else if (saveState === "saving") {
    saveStateLabel = t("saveStateSaving");
  } else if (
    saveState === "unsaved" ||
    (redesigned && articleId && !title.trim())
  ) {
    saveStateLabel = t("saveStateUnsaved");
  } else if (redesigned && savedAt) {
    saveStateLabel = copy("savedAt", { time: savedAt });
  } else if (saveState === "saved") {
    saveStateLabel = t("saveStateSavedAt", { time: lastSavedAt ?? "--:--" });
  } else if (redesigned && !articleId) {
    saveStateLabel = copy("unsavedDraft");
  }

  const PreviewTitle = redesigned && previewHeadingLevel === 2 ? "h2" : "h1";

  function closeImageForm() {
    setImageFormOpen(false);
    imageTrigger.current?.focus();
  }

  const insertTools = (
    <>
      <EditorToolbarButton
        redesigned={redesigned}
        variant={redesigned ? "outline" : "ghost"}
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        ref={redesigned ? imageTrigger : undefined}
        onClick={() => {
          setImageFormOpen((open) => redesigned || !open);
          setImageUrlError(false);
          if (redesigned)
            requestAnimationFrame(() => imageInput.current?.focus());
        }}
        disabled={!editorRef || previewing}
        aria-expanded={imageFormOpen}
        aria-controls={redesigned && imageFormOpen ? imageFormId : undefined}
      >
        {redesigned && <ImagePlus aria-hidden />}
        {redesigned ? copy("insertImage") : t("insertImage")}
      </EditorToolbarButton>
      <EditorToolbarButton
        redesigned={redesigned}
        variant={redesigned ? "outline" : "ghost"}
        type="button"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => executeSlashCommand("video")}
        disabled={!editorRef || previewing}
      >
        {redesigned && <Video aria-hidden />}
        {redesigned ? copy("insertVideo") : t("insertVideo")}
      </EditorToolbarButton>
    </>
  );
  const publishTools = (
    <>
      <EditorToolbarButton
        redesigned={redesigned}
        variant="outline"
        type="button"
        aria-pressed={previewing}
        onClick={() => setPreviewing((on) => !on)}
      >
        {previewing ? t("backToEditing") : t("preview")}
      </EditorToolbarButton>
      <EditorToolbarButton
        redesigned={redesigned}
        variant="default"
        type="button"
        ref={editorial ? handInButton : undefined}
        onClick={() => setPublishDialogOpen(true)}
      >
        {redesigned || editorial ? submitLabel : submitLabel.toUpperCase()}
      </EditorToolbarButton>
    </>
  );

  // --- Render ---

  return (
    <div>
      {/* Changes-requested banner */}
      {initialData?.reviewNote &&
        (initialData.reviewStatus === "changes_requested" ||
          (behaviour.keepReviewNoteWhileWriting &&
            initialData.reviewStatus == null)) && (
          <div className="border-border text-foreground mb-6 rounded border px-4 py-3">
            <SectionLabel bordered={false}>
              {t("changesRequested")}
            </SectionLabel>
            <p className="mt-1 text-sm whitespace-pre-wrap">
              {initialData.reviewNote}
            </p>
          </div>
        )}

      {/* Toast messages */}
      {message && (
        <div
          className={`mb-6 rounded border px-4 py-2 text-sm ${message.type === "success" ? "border-success/30 bg-success/10 text-success" : "border-destructive/30 bg-destructive/10 text-destructive"}`}
        >
          {message.text}
        </div>
      )}

      {/* Sticky top bar */}
      <div
        data-hub-editor-bar={redesigned ? "" : undefined}
        className={cn(
          "sticky z-30 border-b py-2.5",
          editorial
            ? "bg-background top-[calc(var(--shell-top-offset)+var(--shell-header-border))]"
            : "bg-background/95 border-border/50 top-28 -mx-6 px-6 backdrop-blur sm:-mx-12 sm:px-12 lg:top-14",
        )}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span
              role="status"
              aria-live="polite"
              className={
                redesigned
                  ? "text-foreground font-medium"
                  : "border-border text-foreground bg-background inline-flex h-6 items-center rounded-full border px-2 font-mono"
              }
            >
              {saveStateLabel}
            </span>
            <span className="text-muted-foreground">
              {t("wordsCount", { count: wordCount })}
            </span>
            <span className="text-muted-foreground">
              {t("readingMinutes", { count: readingMinutes })}
            </span>
            <span className="text-muted-foreground hidden sm:inline">
              {t("slashHint")}
            </span>
          </div>
          <div
            data-hub-editor-actions={redesigned ? "" : undefined}
            className={cn(
              "flex items-center gap-2",
              editorial &&
                "flex-wrap [&_button]:min-h-11 [&_button]:font-sans [&_button]:tracking-normal sm:[&_button]:min-h-8",
            )}
          >
            {redesigned ? (
              <>
                <div
                  role="group"
                  aria-label={copy("insertTools")}
                  className="flex flex-wrap items-center gap-2"
                >
                  {insertTools}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {publishTools}
                </div>
              </>
            ) : (
              <>
                {insertTools}
                {publishTools}
              </>
            )}
          </div>
        </div>
      </div>

      {imageFormOpen && !previewing && (
        <form
          id={redesigned ? imageFormId : undefined}
          className="border-border mt-3 flex flex-wrap items-end gap-2 border-b pb-3"
          onSubmit={(event) => {
            event.preventDefault();
            insertImage();
          }}
          onKeyDown={
            redesigned
              ? (event) => {
                  if (event.key === "Escape") closeImageForm();
                }
              : undefined
          }
        >
          <label className="flex min-w-48 flex-1 flex-col gap-1">
            <span className="text-muted-foreground font-mono text-xs tracking-wider">
              {t("imageUrl")}
            </span>
            <input
              ref={redesigned ? imageInput : undefined}
              aria-label={t("imageUrl")}
              value={imageUrlInput}
              onChange={(event) => {
                setImageUrlInput(event.target.value);
                setImageUrlError(false);
              }}
              placeholder="https://..."
              className="border-border rounded border bg-transparent px-2 py-1.5 text-sm focus:outline-none"
            />
          </label>
          <label className="flex w-48 flex-col gap-1">
            <span className="text-muted-foreground font-mono text-xs tracking-wider">
              {t("imageAlt")}
            </span>
            <input
              aria-label={t("imageAlt")}
              value={imageAltInput}
              onChange={(event) => setImageAltInput(event.target.value)}
              className="border-border rounded border bg-transparent px-2 py-1.5 text-sm focus:outline-none"
            />
          </label>
          {redesigned ? (
            <div className="flex gap-2">
              <Button variant="ghost" type="button" onClick={closeImageForm}>
                {copy("cancelInsert")}
              </Button>
              <Button variant="outline" type="submit">
                {t("insertImageConfirm")}
              </Button>
            </div>
          ) : (
            <button
              type="submit"
              className="border-border hover:bg-accent rounded border px-3 py-1.5 font-mono text-xs tracking-wider"
            >
              {t("insertImageConfirm")}
            </button>
          )}
          {imageUrlError && (
            <p className="text-destructive w-full text-xs">
              {t("imageUrlInvalid")}
            </p>
          )}
        </form>
      )}

      {/* Borderless title */}
      {previewing ? (
        <PreviewTitle
          data-hub-preview-title={redesigned ? "" : undefined}
          className="mt-8 text-3xl leading-tight font-semibold tracking-tight"
        >
          {title.trim() || t("previewUntitled")}
        </PreviewTitle>
      ) : (
        <input
          type="text"
          value={title}
          onChange={(e) =>
            dispatch({
              type: "SET_FIELD",
              field: "title",
              payload: e.target.value,
            })
          }
          placeholder={t("articleTitlePlaceholder")}
          aria-label={
            editorial
              ? tMagazine("titleLabel")
              : redesigned
                ? t("title")
                : undefined
          }
          data-hub-article-title={redesigned ? "" : undefined}
          className={cn(
            "mt-8 w-full bg-transparent text-3xl leading-tight font-semibold tracking-tight",
            editorial || redesigned
              ? "placeholder:text-muted-foreground focus-visible:outline-ring rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4"
              : "placeholder:text-muted-foreground/40 focus:outline-none",
          )}
        />
      )}

      {!previewing && (
        <label
          className={cn("mt-4 flex flex-col gap-1", redesigned && "max-w-sm")}
        >
          <span
            className={
              redesigned
                ? "text-muted-foreground text-sm font-medium"
                : "text-muted-foreground font-mono text-xs tracking-wider"
            }
          >
            {t("coverImage")}
          </span>
          <input
            aria-label={t("coverImage")}
            value={mediaUrl}
            onChange={(event) =>
              dispatch({
                type: "SET_FIELD",
                field: "mediaUrl",
                payload: event.target.value,
              })
            }
            placeholder="https://..."
            className={cn(
              "border-border rounded border bg-transparent px-2 py-1.5 text-sm",
              editorial
                ? "focus-visible:outline-ring min-h-11 focus-visible:outline-2 sm:min-h-9"
                : "focus:outline-none",
            )}
          />
        </label>
      )}
      {previewing && httpsImageUrl(mediaUrl) && (
        // eslint-disable-next-line @next/next/no-img-element -- arbitrary cover hosts
        <img
          src={httpsImageUrl(mediaUrl) ?? ""}
          alt=""
          loading="lazy"
          decoding="async"
          className="mt-8 h-auto w-full rounded"
        />
      )}

      {/* Subtle separator */}
      <div
        className={cn("border-border my-4 border-b", redesigned && "mb-3")}
      />

      {/* Content editor */}
      {redesigned && !previewing && (
        <p className="text-foreground mb-2 text-sm font-medium">
          {copy("bodyLabel")}
        </p>
      )}
      <div
        className="editor-anchor relative"
        data-hub-block-tools={redesigned ? "" : undefined}
        data-hub-reading-measure={redesigned ? "" : undefined}
        ref={setEditorAnchor}
        hidden={previewing}
      >
        <LexicalComposer initialConfig={initialConfig}>
          <EditorBridge onReady={setEditorRef} />
          <RichTextPlugin
            contentEditable={
              <ContentEditable
                aria-label={
                  editorial
                    ? tMagazine("bodyLabel")
                    : redesigned
                      ? copy("bodyLabel")
                      : undefined
                }
                className={cn(
                  "leading-relaxed",
                  redesigned
                    ? "border-border focus-visible:outline-ring min-h-56 rounded-md border py-3 pr-14 pl-3 text-sm focus-visible:outline-2 sm:min-h-80 lg:pr-3"
                    : "min-h-[60vh] pl-14",
                  editorial &&
                    "focus-visible:outline-ring rounded-sm pr-2 text-base focus-visible:outline-2 focus-visible:outline-offset-4",
                  !redesigned && !editorial && "text-sm focus:outline-none",
                )}
                onKeyDown={handleEditorKeyDown}
              />
            }
            placeholder={
              editorial ? (
                <p className="text-muted-foreground pointer-events-none absolute top-0 left-14 text-base">
                  {tMagazine("emptyBody")}
                </p>
              ) : redesigned ? (
                <div
                  aria-hidden
                  className="text-muted-foreground pointer-events-none absolute inset-x-0 top-3 pr-14 pl-3 text-sm leading-relaxed lg:pr-3"
                >
                  {copy("bodyPrompt")}
                </div>
              ) : undefined
            }
            ErrorBoundary={LexicalErrorBoundary}
          />
          <HistoryPlugin />
          <ListPlugin />
          <HorizontalRulePlugin />
          <CheckListPlugin />
          <LinkPlugin />
          <ArticlePastePlugin />
          <OnChangePlugin onChange={handleEditorChange} />
          <BlockHandles
            editor={editorRef}
            anchorElem={editorAnchor}
            showDock={redesigned}
          />
        </LexicalComposer>

        <FloatingToolbar editor={editorRef} />

        <SlashCommandMenu
          slash={slash}
          slashDispatch={slashDispatch}
          filteredCommands={filteredSlashCommands}
          groupedCommands={groupedCommands}
          onExecute={executeSlashCommand}
        />
      </div>

      {previewing && (
        <article
          aria-label={t("previewLabel")}
          data-hub-reading-measure={redesigned ? "" : undefined}
          className="mt-4"
        >
          {editorState ? (
            renderLexicalDocument(editorState)
          ) : (
            <p className="text-muted-foreground text-sm">{t("previewEmpty")}</p>
          )}
        </article>
      )}

      <PrePublishDialog
        open={publishDialogOpen}
        editorial={editorial}
        returnFocus={handInButton}
        onClose={() => setPublishDialogOpen(false)}
        onSubmit={handleSubmit}
        submitting={submitting}
        submitLabel={submitLabel}
        title={t(behaviour.prePublishTitleKey)}
        subtitle={t(behaviour.prePublishSubtitleKey)}
        blockingChecks={blockingChecks}
        warningChecks={warningChecks}
        outline={outline}
        type={type}
        tags={tags}
        mediaUrl={mediaUrl}
        tagInput={tagInput}
        onTagInputChange={setTagInput}
        onAddTag={addTag}
        dispatch={dispatch}
      />
    </div>
  );
}
