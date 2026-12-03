import { routing } from "@/i18n/routing";

/**
 * Pages that have a markdown twin, as paths without the locale.
 *
 * Kept apart from the documents so the middleware can match a request without
 * bundling their text. `documents.ts` is typed against this list, so a path
 * without a document does not compile.
 */
export const MARKDOWN_PAGES = {
  "/": ["en"],
  "/about": routing.locales,
  "/contact": routing.locales,
  "/developers": routing.locales,
  "/guides/register-agent-mcp": routing.locales,
  "/guides/mcp-registry-vs-community-hub": routing.locales,
  "/guides/agent-ready-community": routing.locales,
} as const satisfies Record<string, readonly string[]>;

export type MarkdownPagePath = keyof typeof MARKDOWN_PAGES;
export type MarkdownLocale = (typeof routing.locales)[number];
export type MarkdownPageRef = {
  locale: MarkdownLocale;
  path: MarkdownPagePath;
};

/** `/en/about` to its document, or null when the page has no twin. */
export function markdownPageFor(pathname: string): MarkdownPageRef | null {
  const [, first, ...rest] = pathname.replace(/\/+$/, "").split("/");
  const locale = routing.locales.find((item) => item === first);
  if (!locale) return null;
  const path = `/${rest.join("/")}`;
  if (!Object.hasOwn(MARKDOWN_PAGES, path)) return null;
  const locales: readonly string[] = MARKDOWN_PAGES[path as MarkdownPagePath];
  if (!locales.includes(locale)) return null;
  return { locale, path: path as MarkdownPagePath };
}

/** Public URL path of the twin: `/en/about.md`, or `/index.md` for home. */
export function markdownTwinPath({ locale, path }: MarkdownPageRef): string {
  return path === "/" ? "/index.md" : `/${locale}${path}.md`;
}

/** The internal route that renders the twin. */
export function markdownRoutePath({ locale, path }: MarkdownPageRef): string {
  return `/api/markdown/${locale}${path === "/" ? "" : path}`;
}
