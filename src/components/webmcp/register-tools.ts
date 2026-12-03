import type { PublicApiIndex } from "@/lib/public-api/openapi";

type BrowserTool = {
  name: string;
  title: string;
  description: string;
  inputSchema: unknown;
  annotations: { readOnlyHint: true; untrustedContentHint: true };
  execute: (input: Record<string, unknown>) => Promise<string>;
};

/** The part of WebMCP this page uses. */
export type ModelContext = {
  registerTool: (
    tool: BrowserTool,
    options?: { signal?: AbortSignal },
  ) => unknown;
};

/** The browser's WebMCP entry point, or null in browsers without it. */
export function findModelContext(): ModelContext | null {
  const holders = [document, navigator] as { modelContext?: ModelContext }[];
  for (const { modelContext } of holders) {
    if (typeof modelContext?.registerTool === "function") return modelContext;
  }
  return null;
}

/** The request for one call: path parameters first, the rest as a query. */
export function toolRequestPath(
  template: string,
  input: Record<string, unknown>,
): string {
  const rest = new URLSearchParams();
  let path = template;
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    const text = typeof value === "string" ? value : JSON.stringify(value);
    if (path.includes(`{${key}}`)) {
      path = path.replace(`{${key}}`, encodeURIComponent(text));
    } else {
      rest.set(key, text);
    }
  }
  return rest.size > 0 ? `${path}?${rest.toString()}` : path;
}

/** Offers the public read API to an agent in the visitor's browser. */
export function registerBrowserTools(
  context: ModelContext,
  operations: PublicApiIndex["operations"],
  signal: AbortSignal,
) {
  for (const { name, title, description, path, inputSchema } of operations) {
    context.registerTool(
      {
        name,
        title,
        description,
        inputSchema,
        annotations: { readOnlyHint: true, untrustedContentHint: true },
        execute: async (input) => {
          const response = await fetch(toolRequestPath(path, input), {
            // Public data only: never act with the visitor's session.
            credentials: "omit",
          });
          return response.text();
        },
      },
      { signal },
    );
  }
}
