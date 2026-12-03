import {
  buildStartupProfilePath,
  parseStartupDirectoryQuery,
  type StartupPublicCard,
} from "@/lib/investigations/startups";
import { absoluteLocaleUrl } from "@/lib/metadata";
import type { PublicInput, PublicResult } from "@/lib/public-api/contract";
import {
  loadApprovedPublicStartupBySlug,
  loadStartupDirectory,
} from "@/server/startups/queries";

import { pageOf } from "./page";

/** Company facts only. People (founders) and coordinates stay on the page. */
function toStartup(card: StartupPublicCard, lang: string) {
  return {
    slug: card.slug,
    name: card.name,
    description: card.description,
    category: card.category,
    homepage: card.homepage,
    region: card.region,
    country: card.country,
    stage: card.stage,
    usesAi: card.usesAi ?? null,
    openJobs: card.openRoleCount,
    jobsUrl: card.jobsUrl,
    verified: card.verified === true,
    sources: card.sources,
    url: absoluteLocaleUrl(lang, buildStartupProfilePath(card.slug)),
  };
}

export async function searchStartups(
  input: PublicInput<"search-startups">,
): Promise<PublicResult<"search-startups">> {
  const { items, total } = await loadStartupDirectory({
    query: parseStartupDirectoryQuery({
      q: input.q,
      category: input.category,
      region: input.region,
      hiring: input.hiring,
      ai: input.ai,
      sort: input.sort,
      page: input.page,
    }),
    locale: input.lang,
    scope: "page",
  });
  return pageOf(
    items.map((card) => toStartup(card, input.lang)),
    input.page,
    total,
  );
}

export async function getStartup(
  input: PublicInput<"get-startup">,
): Promise<PublicResult<"get-startup"> | null> {
  const card = await loadApprovedPublicStartupBySlug(input.slug);
  return card ? { data: toStartup(card, input.lang) } : null;
}
