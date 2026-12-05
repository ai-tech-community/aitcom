import { lexicalStructuredText, readStoredLexical } from "@/lib/lexical-text";
import { forumBodyToLexical, lexicalToForumBody } from "./forum-body";

/**
 * Rule section content is stored as Lexical (the `content` richText field of
 * `community-rules`), but the settings form edits it as text with the same
 * light markdown the forum form uses. These two functions are the only
 * crossing between the two shapes.
 */
export function ruleTextToLexical(text: string) {
  return forumBodyToLexical(text);
}

/**
 * The editable text of stored rule content. Content the form syntax can
 * reproduce exactly comes back as that syntax; richer content (for example
 * headings written in the Payload admin) falls back to its structured text,
 * so the form never opens a section with an empty box.
 */
export function ruleLexicalToText(value: unknown): string {
  const state = readStoredLexical(value);
  if (typeof state === "string") return state.trim();
  return lexicalToForumBody(state) || lexicalStructuredText(state);
}
