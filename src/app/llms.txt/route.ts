import { renderLlmsTxt } from "@/lib/agent-docs/documents";

export async function GET() {
  return new Response(await renderLlmsTxt(), {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
