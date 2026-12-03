import {
  applyStartupJobsQuery,
  parseStartupJobsQuery,
  type StartupRoleListing,
} from "@/lib/investigations/startup-roles";
import {
  buildStartupProfilePath,
  buildStartupRolePath,
} from "@/lib/investigations/startups";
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

function toJob(role: StartupRoleListing) {
  return {
    slug: role.slug,
    title: role.title,
    company: {
      slug: role.startupSlug,
      name: role.startupName,
      url: absoluteLocaleUrl("en", buildStartupProfilePath(role.startupSlug)),
    },
    location: role.location,
    workType: role.workType,
    isAi: role.isAi ?? null,
    status: role.status,
    postedAt: role.postedAt ?? null,
    sourceUrl: role.sourceUrl,
    applyUrl: role.applyUrl,
    url: absoluteLocaleUrl("en", buildStartupRolePath(role.slug)),
  };
}

export async function searchJobs(
  input: PublicInput<"search-jobs">,
): Promise<PublicResult<"search-jobs">> {
  const query = parseStartupJobsQuery({
    q: input.q,
    company: input.company,
    location: input.location,
    workType: input.workType,
    ai: input.ai,
    sort: input.sort,
  });
  const [roles, matches] = await Promise.all([
    board.get("open", loadPublicStartupRoles),
    loadPublicStartupRoleMatches(query.q),
  ]);
  const found = applyStartupJobsQuery(roles, query, matches);
  return pageOf(
    pageSlice(found, input.page).map(toJob),
    input.page,
    found.length,
  );
}

export async function getJob(
  input: PublicInput<"get-job">,
): Promise<PublicResult<"get-job"> | null> {
  const role = await loadPublicStartupRoleBySlug(input.slug);
  if (!role) return null;
  return { data: { ...toJob(role), description: role.descriptionText } };
}
