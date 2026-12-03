/** Markdown response. `Vary: Accept` because some URLs also serve HTML. */
export function markdownResponse(body: string, canonical?: string): Response {
  const headers = new Headers({
    "Content-Type": "text/markdown; charset=utf-8",
    Vary: "Accept",
  });
  if (canonical) headers.set("Link", `<${canonical}>; rel="canonical"`);
  return new Response(body, { headers });
}
