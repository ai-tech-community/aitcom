import type { Article } from "@/payload-types";
import { lexicalPlainText } from "@/lib/lexical-text";

export function blogPreview(content: Article["content"]) {
  const paragraph = content?.root?.children?.find(
    (node) => node.type === "paragraph" && lexicalPlainText({ root: node }),
  );
  return paragraph ? lexicalPlainText({ root: paragraph }).slice(0, 320) : "";
}

export function articleReadingContent(
  content: Article["content"],
  title: string,
) {
  const first = content?.root?.children?.[0];
  if (first?.type !== "heading") return content;
  const normalize = (text: string) =>
    text
      .replace(/[’‘]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/\s+/g, " ")
      .trim();
  if (normalize(lexicalPlainText({ root: first })) !== normalize(title))
    return content;
  return {
    ...content,
    root: { ...content.root, children: content.root.children.slice(1) },
  };
}
