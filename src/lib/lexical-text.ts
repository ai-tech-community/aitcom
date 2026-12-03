/**
 * The plain text of Lexical content: one rule for every reader of it. Pure
 * and client-safe (no React, no server imports), so a server validation and
 * the client check that mirrors it share the same code and cannot drift
 * apart.
 */

/** The part of a Lexical node the text rule reads. */
export type LexicalTextNode = {
  text?: string;
  children?: LexicalTextNode[];
};

/** The text of a list of nodes, words joined by single spaces, trimmed. */
export function extractPlainText(nodes: readonly LexicalTextNode[]): string {
  return nodes
    .map((n) => {
      if (typeof n.text === "string") return n.text;
      if (n.children?.length) return extractPlainText(n.children);
      return "";
    })
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The plain text of a Lexical editor state (`{ root: { children } }`);
 * "" for anything else (null, a string, a malformed value).
 */
export function lexicalPlainText(state: unknown): string {
  const children = (state as { root?: { children?: unknown } } | null)?.root
    ?.children;
  return Array.isArray(children)
    ? extractPlainText(children as LexicalTextNode[])
    : "";
}

/** Whether a Lexical editor state holds some text. */
export function lexicalHasText(state: unknown): boolean {
  return lexicalPlainText(state).length > 0;
}

/** Lexical state as stored: some rows keep it as a JSON string. */
export function readStoredLexical(value: unknown): unknown {
  if (typeof value !== "string" || !value.trimStart().startsWith("{"))
    return value;
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && "root" in parsed
      ? parsed
      : value;
  } catch {
    return value;
  }
}

type LexicalBlockNode = {
  type?: string;
  text?: string;
  url?: string;
  fields?: { url?: string | null };
  children?: LexicalBlockNode[];
};

function inlineText(node: LexicalBlockNode): string {
  if (node.type === "linebreak") return "\n";
  if (node.type === "tab") return " ";
  if (typeof node.text === "string") return node.text;
  const text = (node.children ?? []).map(inlineText).join("");
  const href = node.fields?.url ?? node.url;
  return href && /^https?:/.test(href) && !text.includes(href)
    ? `${text} (${href})`
    : text;
}

function listLines(node: LexicalBlockNode, depth: number): string[] {
  return (node.children ?? []).flatMap((item) => {
    const children = item.children ?? [];
    const text = inlineText({
      children: children.filter((c) => c.type !== "list"),
    }).trim();
    return [
      ...(text ? [`${"  ".repeat(depth)}- ${text}`] : []),
      ...children
        .filter((c) => c.type === "list")
        .flatMap((c) => listLines(c, depth + 1)),
    ];
  });
}

/**
 * Lexical content as text that keeps its shape: blocks apart, one line per
 * list item, line breaks, and the address of each link.
 */
export function lexicalStructuredText(value: unknown): string {
  const state = readStoredLexical(value);
  if (typeof state === "string") return state.trim();
  const children = (state as { root?: { children?: unknown } } | null)?.root
    ?.children;
  if (!Array.isArray(children)) return "";
  return (children as LexicalBlockNode[])
    .map((node) =>
      node.type === "list"
        ? listLines(node, 0).join("\n")
        : inlineText(node).trim(),
    )
    .filter((block) => block.length > 0)
    .join("\n\n");
}
