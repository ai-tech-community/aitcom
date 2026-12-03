import { renderAgentDocument } from "@/lib/agent-docs/documents";
import { markdownPageFor } from "@/lib/agent-docs/paths";
import { markdownResponse } from "@/lib/agent-docs/respond";
import { absoluteLocaleUrl } from "@/lib/metadata";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ page: string[] }> },
) {
  const { page } = await params;
  const ref = markdownPageFor(`/${page.join("/")}`);
  if (!ref) return new Response("Not found\n", { status: 404 });
  return markdownResponse(
    await renderAgentDocument(ref),
    absoluteLocaleUrl(ref.locale, ref.path),
  );
}
