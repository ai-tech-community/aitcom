import { resolveLocale } from "@/i18n/messages";

import { parseStartupDirectoryQuery } from "@/lib/investigations/startups";
import { userIsHubOperator } from "@/server/awesome-ai-oss/operator";
import { getSession } from "@/server/better-auth/server";
import { queryStartupDirectory } from "@/server/startups/queries";

export const dynamic = "force-dynamic";

/**
 * Directory pages after the first paint. `scope=page` (the default) returns
 * one page of 24 cards. `scope=map` returns every match for the map, which
 * is loaded by the client and is not part of the document HTML.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = parseStartupDirectoryQuery({
    q: url.searchParams.get("q") ?? undefined,
    category: url.searchParams.get("category") ?? undefined,
    industry: url.searchParams.get("industry") ?? undefined,
    region: url.searchParams.get("region") ?? undefined,
    stage: url.searchParams.get("stage") ?? undefined,
    status: url.searchParams.get("status") ?? undefined,
    exit: url.searchParams.get("exit") ?? undefined,
    hiring: url.searchParams.get("hiring") ?? undefined,
    ai: url.searchParams.get("ai") ?? undefined,
    sort: url.searchParams.get("sort") ?? undefined,
    page: url.searchParams.get("page") ?? undefined,
    view: url.searchParams.get("view") ?? undefined,
  });
  const session = await getSession();
  const includePending = session?.user
    ? await userIsHubOperator(session.user.id)
    : false;
  const listing = await queryStartupDirectory({
    query,
    locale: resolveLocale(url.searchParams.get("locale")),
    includePending,
    scope: url.searchParams.get("scope") === "map" ? "map" : "page",
  });
  return Response.json(listing, {
    headers: { "cache-control": "private, no-store" },
  });
}
