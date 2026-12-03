import {
  applyStartupJobsQuery,
  parseStartupJobsSort,
  type StartupJobsQuery,
  type StartupRoleListing,
} from "@/lib/investigations/startup-roles";
import {
  buildStartupProfilePath,
  buildStartupRolePath,
} from "@/lib/investigations/startups";
import { hasStartupJobsSearch } from "@/lib/investigations/startup-jobs-search";
import { absoluteLocaleUrl } from "@/lib/metadata";
import type { PublicInput, PublicResult } from "@/lib/public-api/contract";
import {
  loadPublicStartupRoleBySlug,
  loadPublicStartupRoleMatches,
  loadPublicStartupRoles,
} from "@/server/startups/queries";
import { createTtlMemo } from "@/server/ttl-memo";

import { pageOf, pageSlice } from "./page";

// The board is thousands of rows: read it at most once a minute per instance.
const board = createTtlMemo<"open", StartupRoleListing[]>(60_000);

function toJob(role: StartupRoleListing, lang: string) {
  return {
    slug: role.slug,
    title: role.title,
    company: {
      slug: role.startupSlug,
      name: role.startupName,
      url: absoluteLocaleUrl(lang, buildStartupProfilePath(role.startupSlug)),
    },
    location: role.location,
    workType: role.workType,
    isAi: role.isAi ?? null,
    status: role.status,
    postedAt: role.postedAt ?? null,
    sourceUrl: role.sourceUrl,
    applyUrl: role.applyUrl,
    url: absoluteLocaleUrl(lang, buildStartupRolePath(role.slug)),
  };
}

export async function searchJobs(
  input: PublicInput<"search-jobs">,
): Promise<PublicResult<"search-jobs">> {
  const q = input.q ?? "";
  // Punctuation alone has no words to find. It must not list every job.
  if (q && !hasStartupJobsSearch(q)) return pageOf([], input.page, 0);
  // Built directly: the page's URL parser drops a filter it does not
  // recognise, and that would widen the answer to other companies' jobs.
  const query: StartupJobsQuery = {
    q,
    company: input.company ?? "",
    location: input.location ?? "",
    workType: input.workType ?? "",
    ai: input.ai ?? "all",
    sort: parseStartupJobsSort(input.sort, q),
    page: input.page,
  };
  const [roles, matches] = await Promise.all([
    board.get("open", loadPublicStartupRoles),
    loadPublicStartupRoleMatches(query.q),
  ]);
  const found = applyStartupJobsQuery(roles, query, matches);
  return pageOf(
    pageSlice(found, input.page).map((role) => toJob(role, input.lang)),
    input.page,
    found.length,
  );
}

export async function getJob(
  input: PublicInput<"get-job">,
): Promise<PublicResult<"get-job"> | null> {
  const role = await loadPublicStartupRoleBySlug(input.slug);
  if (!role) return null;
  return {
    data: { ...toJob(role, input.lang), description: role.descriptionText },
  };
}
