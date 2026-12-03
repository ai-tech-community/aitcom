import { cache } from "react";
import {
  and,
  asc,
  count,
  desc,
  eq,
  getTableColumns,
  gt,
  ilike,
  inArray,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";

import {
  AI_TOOLS_LIST_CATEGORIES,
  isAiToolsHubStartup,
} from "@/lib/investigations/ai-tools-list";
import {
  isThinStartupProfile,
  startupProfileIndexInput,
} from "@/lib/investigations/startup-profile-index";
import {
  displayStartupFounders,
  displayStartupInvestors,
  displayStartupSources,
  parseStartupClaimDraft,
  parseStartupClaimStatus,
  parseStartupExitOn,
  parseStartupExitStatus,
  STARTUP_CATEGORY_IDS,
  parseStartupSlug,
  presentText,
  normalizeStartupHomepage,
  startupClaimVerified,
  startupSlugFromName,
  type StartupClaimDraft,
  type StartupClaimStatus,
  type StartupDirectoryQuery,
  type StartupLocale,
  type StartupPublicCard,
  type StartupSort,
} from "@/lib/investigations/startups";
import {
  emptyStartupDirectoryListing,
  startupDirectoryWindow,
  startupLikeContains,
  startupSearchCategoryIds,
  startupSearchMatchesUsesAiLabel,
  type StartupDirectoryListing,
  type StartupDirectoryScope,
} from "@/lib/investigations/startup-directory-page";
import { isStartupCountryCode } from "@/lib/investigations/startups-countries";
import {
  isNoindexOpenJob,
  OPEN_JOB_JS_WHITESPACE,
  OPEN_JOB_NON_BMP_PATTERN,
  openJobSitemapDescription,
  openJobSitemapNeedsBody,
} from "@/lib/investigations/job-indexability";
import {
  parseStartupRoleTitle,
  sanitizeStartupRoleDescription,
  type StartupRoleListing,
  type StartupRolePublic,
  type StartupRoleTextMatches,
} from "@/lib/investigations/startup-roles";
import {
  startupRoleSearchPlan,
  type StartupRoleSearchTerm,
} from "@/lib/investigations/startup-jobs-search";
import { db } from "@/server/db";
import { startupRoles, startups } from "@/server/db/schema";

function asFiniteCount(value: unknown): number {
  const n = typeof value === "bigint" ? Number(value) : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function errorText(error: unknown): string {
  if (typeof error === "string") return error;
  if (!error || typeof error !== "object") return "";
  const record = error as { message?: unknown; cause?: unknown };
  const message = typeof record.message === "string" ? record.message : "";
  return `${message}\n${errorText(record.cause)}`;
}

/** Preview builds skip migrations, so newer startup columns may not exist yet. */
function isMissingUsesAiColumn(error: unknown): boolean {
  return errorText(error).includes("uses_ai");
}

function isMissingProfileFlagColumn(error: unknown): boolean {
  const text = errorText(error);
  if (!/does not exist/i.test(text)) return false;
  return text.includes("looking_for_cofounder") || text.includes('"hiring"');
}

function isMissingClaimColumn(error: unknown): boolean {
  const text = errorText(error);
  return (
    text.includes("claim_status") ||
    text.includes("claimed_by_user_id") ||
    text.includes("claimed_at") ||
    text.includes("claim_draft")
  );
}

type StartupRow = typeof startups.$inferSelect;

type StartupColumnOmit = {
  claim: boolean;
  profileFlags: boolean;
  usesAi: boolean;
};

const allStartupColumns = getTableColumns(startups);

function withoutClaim<
  T extends {
    claimStatus: unknown;
    claimedByUserId: unknown;
    claimedAt: unknown;
    claimDraft: unknown;
  },
>(columns: T) {
  const { claimStatus, claimedByUserId, claimedAt, claimDraft, ...rest } =
    columns;
  void claimStatus;
  void claimedByUserId;
  void claimedAt;
  void claimDraft;
  return rest;
}

function withoutProfileFlags<
  T extends { lookingForCofounder: unknown; hiring: unknown },
>(columns: T) {
  const { lookingForCofounder, hiring, ...rest } = columns;
  void lookingForCofounder;
  void hiring;
  return rest;
}

function withoutUsesAi<T extends { usesAi: unknown }>(columns: T) {
  const { usesAi, ...rest } = columns;
  void usesAi;
  return rest;
}

function columnsFor(omit: StartupColumnOmit) {
  const claim = omit.claim
    ? withoutClaim(allStartupColumns)
    : allStartupColumns;
  const flags = omit.profileFlags ? withoutProfileFlags(claim) : claim;
  return omit.usesAi ? withoutUsesAi(flags) : flags;
}

function withOmittedColumns(
  row: Partial<StartupRow>,
  omit: StartupColumnOmit,
): StartupRow {
  return {
    ...(row as StartupRow),
    ...(omit.usesAi ? { usesAi: null } : {}),
    ...(omit.profileFlags ? { lookingForCofounder: false, hiring: false } : {}),
    ...(omit.claim
      ? {
          claimStatus: null,
          claimedByUserId: null,
          claimedAt: null,
          claimDraft: null,
        }
      : {}),
  };
}

/**
 * Full row read. Preview databases that have not applied the claim migration,
 * the profile-flag migration, or the older uses_ai migration still return
 * cards. Missing claim fields stay null, so a row is unclaimed and never
 * verified. Missing profile flags read as false. Missing uses_ai reads as null.
 */
async function readStartupRows(
  where: SQL,
  options?: { orderBy?: readonly SQL[]; limit?: number; offset?: number },
): Promise<StartupRow[]> {
  const orderBy = options?.orderBy ?? [];
  const limit = options?.limit;
  const offset = options?.offset;
  const omit: StartupColumnOmit = {
    claim: false,
    profileFlags: false,
    usesAi: false,
  };

  const run = async (): Promise<StartupRow[]> => {
    const partial = omit.claim || omit.profileFlags || omit.usesAi;
    if (!partial) {
      const filtered = db.select().from(startups).where(where);
      const ordered =
        orderBy.length > 0 ? filtered.orderBy(...orderBy) : filtered;
      const limited = limit != null ? ordered.limit(limit) : ordered;
      return offset ? limited.offset(offset) : limited;
    }
    const filtered = db.select(columnsFor(omit)).from(startups).where(where);
    const ordered =
      orderBy.length > 0 ? filtered.orderBy(...orderBy) : filtered;
    const limited = limit != null ? ordered.limit(limit) : ordered;
    const rows = offset ? await limited.offset(offset) : await limited;
    return rows.map((row) => withOmittedColumns(row, omit));
  };

  let lastError: unknown;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await run();
    } catch (error) {
      lastError = error;
      let progressed = false;
      if (!omit.claim && isMissingClaimColumn(error)) {
        omit.claim = true;
        progressed = true;
      }
      if (!omit.profileFlags && isMissingProfileFlagColumn(error)) {
        omit.profileFlags = true;
        progressed = true;
      }
      if (!omit.usesAi && isMissingUsesAiColumn(error)) {
        omit.usesAi = true;
        progressed = true;
      }
      if (!progressed) throw error;
    }
  }
  throw lastError;
}

async function listApprovedStartupRows() {
  return readStartupRows(eq(startups.status, "approved"), {
    orderBy: [desc(startups.listedOn), desc(startups.createdAt)],
  });
}

async function findStartupRowBySlug(slug: string) {
  const [row] = await readStartupRows(eq(startups.slug, slug), { limit: 1 });
  return row ?? null;
}

function toPublicCard(row: typeof startups.$inferSelect): StartupPublicCard {
  return {
    id: row.id,
    name: row.name,
    homepage: row.homepage,
    category: row.category,
    sources: displayStartupSources(row.sources ?? []),
    region: presentText(row.region),
    lat: row.lat ?? null,
    lng: row.lng ?? null,
    country: isStartupCountryCode(row.country) ? row.country : null,
    stage: presentText(row.stage),
    logoUrl: presentText(row.logoUrl),
    description: presentText(row.description),
    founders: displayStartupFounders(row.founders),
    investors: displayStartupInvestors(row.investors),
    exitStatus: parseStartupExitStatus(row.exitStatus),
    acquirer: presentText(row.acquirer),
    exitOn: parseStartupExitOn(row.exitOn),
    jobsUrl: row.jobsUrl ? normalizeStartupHomepage(row.jobsUrl) : null,
    listedOn: row.listedOn,
    slug: parseStartupSlug(row.slug) ?? startupSlugFromName(row.name),
    openRoleCount: asFiniteCount(row.openRoleCount),
    usesAi: row.usesAi ?? null,
    lookingForCofounder: row.lookingForCofounder === true,
    hiring: row.hiring === true,
    verified: startupClaimVerified(parseStartupClaimStatus(row.claimStatus)),
  };
}

/** Public directory. DB only — empty table or query failure is a soft empty. */
export async function listApprovedPublicStartups(): Promise<
  StartupPublicCard[]
> {
  try {
    const rows = await listApprovedStartupRows();
    return rows.map((row) => toPublicCard(row));
  } catch {
    return [];
  }
}

/** Listed row count for sitemap pagination — no card payload. */
export async function countApprovedPublicStartups(): Promise<number> {
  try {
    const [row] = await db
      .select({ value: count() })
      .from(startups)
      .where(eq(startups.status, "approved"));
    return asFiniteCount(row?.value);
  } catch {
    return 0;
  }
}

/**
 * Same listed set the Directory / ItemList read. Prefer COUNT(*); if that
 * soft-fails to 0, fall back to `listApprovedPublicStartups().length`.
 */
export async function listedPublicStartupCount(): Promise<number> {
  const counted = await countApprovedPublicStartups();
  if (counted > 0) return counted;
  return (await listApprovedPublicStartups()).length;
}

export type StartupDirectoryRequest = {
  query: StartupDirectoryQuery;
  locale: StartupLocale;
  includePending?: boolean;
  scope?: StartupDirectoryScope;
};

function catalogStatusWhere(includePending: boolean): SQL {
  if (!includePending) return eq(startups.status, "approved");
  return (
    inArray(startups.status, ["approved", "pending"]) ??
    eq(startups.status, "approved")
  );
}

/**
 * Same predicates as `applyStartupDirectoryQuery`. Text search is a substring
 * over name, homepage, region, stage, the locale and English category labels,
 * and the Uses AI label.
 */
function directoryWhere(
  query: StartupDirectoryQuery,
  locale: StartupLocale,
  includePending: boolean,
  omitUsesAi: boolean,
): SQL {
  const parts: SQL[] = [catalogStatusWhere(includePending)];
  if (query.category !== "all") {
    parts.push(eq(startups.category, query.category));
  }
  const region = presentText(query.region === "all" ? null : query.region);
  if (region) parts.push(eq(startups.region, region));
  const stage = presentText(query.stage === "all" ? null : query.stage);
  if (stage) parts.push(eq(startups.stage, stage));
  const status = query.status && query.status !== "all" ? query.status : "all";
  if (status === "active") {
    const active = or(
      isNull(startups.exitStatus),
      sql`${startups.exitStatus} not in ('acquired', 'ipo', 'shutdown')`,
    );
    if (active) parts.push(active);
  } else if (status !== "all") {
    parts.push(eq(startups.exitStatus, status));
  }
  if (query.hiring === "hiring") parts.push(gt(startups.openRoleCount, 0));
  if (!omitUsesAi && query.ai === "yes") parts.push(eq(startups.usesAi, true));
  if (!omitUsesAi && query.ai === "no") parts.push(eq(startups.usesAi, false));

  const needle = query.q.trim().toLowerCase();
  if (needle) {
    const pattern = startupLikeContains(needle);
    const text: SQL[] = [
      ilike(startups.name, pattern),
      ilike(startups.homepage, pattern),
      ilike(startups.region, pattern),
      ilike(startups.stage, pattern),
    ];
    const categories = startupSearchCategoryIds(needle, locale);
    if (categories.length > 0) {
      const categoryMatch = inArray(startups.category, categories);
      if (categoryMatch) text.push(categoryMatch);
    }
    if (!omitUsesAi && startupSearchMatchesUsesAiLabel(needle, locale)) {
      text.push(eq(startups.usesAi, true));
    }
    const search = or(...text);
    if (search) parts.push(search);
  }
  return and(...parts) ?? parts[0]!;
}

function directoryOrder(sort: StartupSort | undefined): SQL[] {
  const key = sort ?? "newest";
  switch (key) {
    case "name":
      return [asc(startups.name)];
    case "category":
      return [
        sql`case ${sql.join(
          STARTUP_CATEGORY_IDS.map(
            (id, index) => sql`when ${startups.category} = ${id} then ${index}`,
          ),
          sql` `,
        )} else ${STARTUP_CATEGORY_IDS.length} end`,
        asc(startups.name),
      ];
    case "newest":
      return [desc(startups.listedOn), asc(startups.name)];
    default: {
      const unreachable: never = key;
      return unreachable;
    }
  }
}

async function countRows(where: SQL): Promise<number> {
  const [row] = await db.select({ value: count() }).from(startups).where(where);
  return asFiniteCount(row?.value);
}

async function loadDirectoryFilterOptions(where: SQL) {
  const [regionRows, stageRows] = await Promise.all([
    db.selectDistinct({ region: startups.region }).from(startups).where(where),
    db.selectDistinct({ stage: startups.stage }).from(startups).where(where),
  ]);
  const regions = new Set<string>();
  const stages = new Set<string>();
  for (const row of regionRows) {
    const region = presentText(row.region);
    if (region) regions.add(region);
  }
  for (const row of stageRows) {
    const stage = presentText(row.stage);
    if (stage) stages.add(stage);
  }
  return {
    regions: [...regions].sort((a, b) => a.localeCompare(b)),
    stages: [...stages].sort((a, b) => a.localeCompare(b)),
  };
}

async function loadDirectoryCounts(
  where: SQL,
  omitUsesAi: boolean,
): Promise<StartupDirectoryListing["counts"]> {
  const summary = omitUsesAi
    ? db
        .select({
          yes: sql<number>`0`,
          no: sql<number>`0`,
          hiring: sql<number>`count(*) filter (where ${startups.openRoleCount} > 0)`,
        })
        .from(startups)
        .where(where)
    : db
        .select({
          yes: sql<number>`count(*) filter (where ${startups.usesAi} is true)`,
          no: sql<number>`count(*) filter (where ${startups.usesAi} is false)`,
          hiring: sql<number>`count(*) filter (where ${startups.openRoleCount} > 0)`,
        })
        .from(startups)
        .where(where);
  const [countryRows, categoryRows, [totals]] = await Promise.all([
    db
      .select({ country: startups.country, value: count() })
      .from(startups)
      .where(where)
      .groupBy(startups.country),
    db
      .select({ category: startups.category, value: count() })
      .from(startups)
      .where(where)
      .groupBy(startups.category),
    summary,
  ]);
  const byCategory = new Map(
    categoryRows.map((row) => [row.category, asFiniteCount(row.value)]),
  );
  return {
    countries: countryRows
      .flatMap((row) =>
        isStartupCountryCode(row.country)
          ? [{ code: row.country, count: asFiniteCount(row.value) }]
          : [],
      )
      .sort((a, b) => b.count - a.count || a.code.localeCompare(b.code)),
    categories: STARTUP_CATEGORY_IDS.map((id) => ({
      id,
      count: byCategory.get(id) ?? 0,
    })),
    ai: {
      yes: asFiniteCount(totals?.yes),
      no: asFiniteCount(totals?.no),
    },
    hiring: asFiniteCount(totals?.hiring),
  };
}

function directoryCard(row: StartupRow): StartupPublicCard {
  const card = toPublicCard(row);
  return row.status === "pending"
    ? { ...card, listingStatus: "pending" }
    : card;
}

async function readStartupDirectory(
  input: StartupDirectoryRequest,
  omitUsesAi: boolean,
): Promise<StartupDirectoryListing> {
  const includePending = input.includePending === true;
  const scope: StartupDirectoryScope = input.scope === "map" ? "map" : "page";
  const catalogWhere = catalogStatusWhere(includePending);
  const filteredWhere = directoryWhere(
    input.query,
    input.locale,
    includePending,
    omitUsesAi,
  );
  const [total, catalogTotal] = await Promise.all([
    countRows(filteredWhere),
    countRows(catalogWhere),
  ]);
  const pageWindow = startupDirectoryWindow(total, input.query.page);
  const rows = await readStartupRows(filteredWhere, {
    orderBy: directoryOrder(input.query.sort),
    ...(scope === "page"
      ? { limit: pageWindow.limit, offset: pageWindow.offset }
      : {}),
  });
  const [filterOptions, counts] = await Promise.all([
    loadDirectoryFilterOptions(catalogWhere),
    loadDirectoryCounts(catalogWhere, omitUsesAi),
  ]);
  return {
    items: rows.map(directoryCard),
    page: scope === "map" ? 1 : pageWindow.page,
    totalPages: scope === "map" ? 1 : pageWindow.totalPages,
    total,
    pageSize: pageWindow.limit,
    catalogTotal,
    filterOptions,
    counts,
  };
}

/**
 * One page of the directory. Throws when it cannot be read, for callers that
 * must tell "no results" from "unavailable". Pages use
 * `queryStartupDirectory`, which shows an empty listing instead.
 */
export async function loadStartupDirectory(
  input: StartupDirectoryRequest,
): Promise<StartupDirectoryListing> {
  try {
    return await readStartupDirectory(input, false);
  } catch (error) {
    if (!isMissingUsesAiColumn(error)) throw error;
    return readStartupDirectory(input, true);
  }
}

const cachedStartupDirectory = cache(async (key: string) => {
  try {
    return await loadStartupDirectory(
      JSON.parse(key) as StartupDirectoryRequest,
    );
  } catch {
    return emptyStartupDirectoryListing();
  }
});

/**
 * One page of the public directory, plus catalog-wide filter options and
 * counts. The page scope never returns more than 24 cards. Map scope is for
 * the client fetch that draws every matching pin, and is not rendered into
 * the initial HTML.
 */
export function queryStartupDirectory(input: StartupDirectoryRequest) {
  return cachedStartupDirectory(
    JSON.stringify({
      query: input.query,
      locale: input.locale,
      includePending: input.includePending === true,
      scope: input.scope === "map" ? "map" : "page",
    }),
  );
}

export async function findStartupByHomepage(homepage: string) {
  const [row] = await db
    .select()
    .from(startups)
    .where(eq(startups.homepage, homepage))
    .limit(1);
  return row ?? null;
}

export async function findStartupById(id: string) {
  const [row] = await db
    .select()
    .from(startups)
    .where(eq(startups.id, id))
    .limit(1);
  return row ?? null;
}

/** Operator and claimant review. Draft stays off the public card. */
export async function findStartupClaimReview(slug: string): Promise<{
  claimStatus: StartupClaimStatus | null;
  claimedByUserId: string | null;
  draft: StartupClaimDraft | null;
} | null> {
  try {
    const parsed = parseStartupSlug(slug);
    if (!parsed) return null;
    const row = await findStartupRowBySlug(parsed);
    if (row?.status !== "approved") return null;
    return {
      claimStatus: parseStartupClaimStatus(row.claimStatus),
      claimedByUserId: row.claimedByUserId ?? null,
      draft: parseStartupClaimDraft(row.claimDraft),
    };
  } catch {
    return null;
  }
}

/** Member submissions waiting for staff. Not part of the public directory. */
export async function listPendingStartups(): Promise<StartupPublicCard[]> {
  try {
    const rows = await readStartupRows(eq(startups.status, "pending"), {
      orderBy: [desc(startups.createdAt)],
    });
    return rows.map((row) => ({
      ...toPublicCard(row),
      listingStatus: "pending" as const,
    }));
  } catch {
    return [];
  }
}

export async function findStartupBySlug(slug: string) {
  const [row] = await db
    .select()
    .from(startups)
    .where(eq(startups.slug, slug))
    .limit(1);
  return row ?? null;
}

/** Throws when the profile cannot be read; null means there is none. */
export async function loadApprovedPublicStartupBySlug(
  slug: string,
): Promise<StartupPublicCard | null> {
  const parsed = parseStartupSlug(slug);
  if (!parsed) return null;
  const row = await findStartupRowBySlug(parsed);
  return row?.status === "approved" ? toPublicCard(row) : null;
}

export async function findApprovedPublicStartupBySlug(
  slug: string,
): Promise<StartupPublicCard | null> {
  try {
    return await loadApprovedPublicStartupBySlug(slug);
  } catch {
    return null;
  }
}

/**
 * Approved public profile paths for the sitemap. Thin profiles (description
 * under 80 characters and no open roles) are omitted. The same
 * `isThinStartupProfile` check noindexes those URLs. A missing blurb can
 * still pass when `startupProfileIndexInput` supplies a sourced answer of
 * at least 80 characters. Enrichment that fills the description, or a scan
 * that records an open role, puts the profile back the same way.
 */
export async function listApprovedPublicStartupSlugs(): Promise<string[]> {
  try {
    const rows = await db
      .select({
        slug: startups.slug,
        description: startups.description,
        openRoleCount: startups.openRoleCount,
      })
      .from(startups)
      .where(eq(startups.status, "approved"));
    return rows.flatMap((row) => {
      const slug = parseStartupSlug(row.slug);
      if (!slug) return [];
      if (
        isThinStartupProfile(
          startupProfileIndexInput({
            slug,
            description: row.description,
            openRoleCount: asFiniteCount(row.openRoleCount),
          }),
        )
      ) {
        return [];
      }
      return [slug];
    });
  } catch {
    return [];
  }
}

/**
 * Approved agents and models that the thin-profile rule still indexes.
 * Sorted by name. Soft-empty when the query fails. No writes.
 */
export async function listAiToolsHubStartups(): Promise<StartupPublicCard[]> {
  const where =
    and(
      eq(startups.status, "approved"),
      inArray(startups.category, [...AI_TOOLS_LIST_CATEGORIES]),
    ) ?? eq(startups.status, "approved");
  try {
    const rows = await readStartupRows(where);
    return rows
      .map((row) => toPublicCard(row))
      .filter((card) => isAiToolsHubStartup(card))
      .sort(
        (a, b) =>
          a.name.localeCompare(b.name, "en", { sensitivity: "base" }) ||
          a.slug.localeCompare(b.slug),
      );
  } catch {
    return [];
  }
}

/** Every role column except the description, which the jobs list never shows. */
const startupRoleListingColumns = {
  id: startupRoles.id,
  startupId: startupRoles.startupId,
  slug: startupRoles.slug,
  title: startupRoles.title,
  location: startupRoles.location,
  workType: startupRoles.workType,
  sourceUrl: startupRoles.sourceUrl,
  applyUrl: startupRoles.applyUrl,
  fetchedAt: startupRoles.fetchedAt,
  postedAt: startupRoles.postedAt,
  board: startupRoles.board,
  status: startupRoles.status,
  createdAt: startupRoles.createdAt,
  isAi: startupRoles.isAi,
};

const { isAi: _startupRoleIsAi, ...startupRoleColumnsWithoutIsAi } =
  getTableColumns(startupRoles);
void _startupRoleIsAi;

type StartupRoleListingRow = {
  [K in keyof typeof startupRoleListingColumns]: (typeof startupRoles.$inferSelect)[K];
};

type StartupRoleOwner = {
  slug: string;
  name: string;
  logoUrl: string | null;
};

function toPublicRoleListing(
  role: StartupRoleListingRow,
  startup: StartupRoleOwner,
): StartupRoleListing | null {
  if (role.status === "pending_review") return null;
  const slug = parseStartupSlug(role.slug);
  const startupSlug = parseStartupSlug(startup.slug);
  if (!slug || !startupSlug) return null;
  const title = parseStartupRoleTitle(role.title) ?? presentText(role.title);
  if (!title) return null;
  return {
    id: role.id,
    startupId: role.startupId,
    startupSlug,
    startupName: startup.name,
    startupLogoUrl: presentText(startup.logoUrl),
    slug,
    title,
    location: presentText(role.location),
    workType: presentText(role.workType),
    sourceUrl: role.sourceUrl,
    applyUrl: presentText(role.applyUrl),
    fetchedAt: role.fetchedAt.toISOString(),
    listedAt: role.createdAt.toISOString(),
    postedAt: role.postedAt?.toISOString() ?? null,
    board: role.board,
    status: role.status,
    isAi: role.isAi ?? null,
  };
}

/** Preview builds skip migrations, so `is_ai` may not exist yet. */
function isMissingIsAiColumn(error: unknown): boolean {
  return errorText(error).includes("is_ai");
}

export function toPublicRole(
  role: typeof startupRoles.$inferSelect,
  startup: StartupRoleOwner,
): StartupRolePublic | null {
  const listing = toPublicRoleListing(role, startup);
  if (!listing) return null;
  return {
    ...listing,
    descriptionText: sanitizeStartupRoleDescription(role.descriptionText),
  };
}

const publicOpenRole = and(
  eq(startups.status, "approved"),
  eq(startupRoles.status, "open"),
);

const { isAi: _listingIsAi, ...startupRoleListingColumnsWithoutIsAi } =
  startupRoleListingColumns;
void _listingIsAi;

function publicRoleListings(
  rows: Array<{
    role: StartupRoleListingRow;
    startupSlug: string;
    startupName: string;
    startupLogoUrl: string | null;
  }>,
): StartupRoleListing[] {
  return rows.flatMap((row) => {
    const role = toPublicRoleListing(row.role, {
      slug: row.startupSlug,
      name: row.startupName,
      logoUrl: row.startupLogoUrl,
    });
    return role ? [role] : [];
  });
}

async function readPublicStartupRoles(
  omitIsAi: boolean,
): Promise<StartupRoleListing[]> {
  const order = [
    desc(startupRoles.fetchedAt),
    desc(startupRoles.createdAt),
  ] as const;
  if (omitIsAi) {
    const rows = await db
      .select({
        role: startupRoleListingColumnsWithoutIsAi,
        startupSlug: startups.slug,
        startupName: startups.name,
        startupLogoUrl: startups.logoUrl,
      })
      .from(startupRoles)
      .innerJoin(startups, eq(startupRoles.startupId, startups.id))
      .where(publicOpenRole)
      .orderBy(...order);
    return publicRoleListings(
      rows.map((row) => ({ ...row, role: { ...row.role, isAi: null } })),
    );
  }
  const rows = await db
    .select({
      role: startupRoleListingColumns,
      startupSlug: startups.slug,
      startupName: startups.name,
      startupLogoUrl: startups.logoUrl,
    })
    .from(startupRoles)
    .innerJoin(startups, eq(startupRoles.startupId, startups.id))
    .where(publicOpenRole)
    .orderBy(...order);
  return publicRoleListings(rows);
}

/** Throws when the board cannot be read. Pages use `listPublicStartupRoles`. */
export async function loadPublicStartupRoles(): Promise<StartupRoleListing[]> {
  try {
    return await readPublicStartupRoles(false);
  } catch (error) {
    if (!isMissingIsAiColumn(error)) throw error;
    return readPublicStartupRoles(true);
  }
}

/**
 * Every public open role, without descriptions. Cached per request: the jobs
 * page reads it for both its metadata and its body.
 */
export const listPublicStartupRoles = cache(
  async (): Promise<StartupRoleListing[]> => {
    try {
      return await loadPublicStartupRoles();
    } catch {
      return [];
    }
  },
);

/**
 * Trigger-maintained column, kept out of the Drizzle table so whole-row
 * selects do not carry it. See the note on `startupRoles` in the schema.
 */
const startupRoleSearchVector = sql`${startupRoles}."search_vector"`;

/**
 * One search word as a tsquery. The stemmed `english` form finds other forms
 * of a whole word ("engineers" → "engineer"). The unstemmed `simple` form
 * finds the word as written: as a prefix for a half-typed word, and exactly
 * for a short one `english` drops as a stop word ("IT"). The vector carries
 * both forms (see the migration). Terms are letters and digits only, so `:*`
 * is the only syntax added.
 */
function searchTermTsQuery({ term, prefix }: StartupRoleSearchTerm): SQL {
  const asWritten = prefix
    ? sql`to_tsquery('simple', ${`${term}:*`})`
    : sql`plainto_tsquery('simple', ${term})`;
  return sql`(plainto_tsquery('english', ${term}) || ${asWritten})`;
}

/**
 * Match tier for best-match order: every word found in the title or company
 * (weights A, B) beats every word found once location and work type (C)
 * count, which beats matches that need the description (D).
 *
 * `ts_rank` alone cannot do this. For an AND query it scores the proximity
 * of whichever query lexemes it finds, not whether all words are present;
 * and a word whose stem differs from its spelling ("remote" → `remot`,
 * `remote`) is two nearby lexemes here. So a role titled "Other | Remote"
 * scored near full for "remote research" with "research" only in its
 * description.
 */
function searchMatchTier(tsQuery: SQL): SQL<number> {
  return sql<number>`case
    when ts_filter(${startupRoleSearchVector}, '{a,b}') @@ (${tsQuery}) then 2
    when ts_filter(${startupRoleSearchVector}, '{a,b,c}') @@ (${tsQuery}) then 1
    else 0
  end`;
}

/**
 * Full-text search over public open roles: title, company, location, work
 * type and description, so a search can span company and role ("stripe
 * engineer"). One GIN-indexed lookup on the trigger-maintained
 * `search_vector` column (migration 20260924c_startup_role_search).
 *
 * Returns role id → best-match order (0 first): match tier; within a tier,
 * `ts_rank` on title, company, location and work type, so a long
 * description repeating a word cannot outrank a short exact title; then
 * `ts_rank` on everything; then company and title so equal scores stay
 * stable.
 * Returns `null` when `q` has no search terms. Throws when the search fails.
 */
export async function loadPublicStartupRoleMatches(
  q: string,
): Promise<StartupRoleTextMatches> {
  const plan = startupRoleSearchPlan(q);
  if (plan.length === 0) return null;
  const tsQuery = sql.join(plan.map(searchTermTsQuery), sql` && `);
  const rows = await db
    .select({ id: startupRoles.id })
    .from(startupRoles)
    .innerJoin(startups, eq(startupRoles.startupId, startups.id))
    .where(and(publicOpenRole, sql`${startupRoleSearchVector} @@ (${tsQuery})`))
    .orderBy(
      desc(searchMatchTier(tsQuery)),
      desc(
        sql`ts_rank(ts_filter(${startupRoleSearchVector}, '{a,b,c}'), (${tsQuery}))`,
      ),
      desc(sql`ts_rank(${startupRoleSearchVector}, (${tsQuery}))`),
      asc(startups.name),
      asc(startupRoles.title),
      asc(startupRoles.id),
    );
  return new Map(rows.map((row, order) => [row.id, order]));
}

/** The same matches for pages, which show no results when the search fails. */
export const matchPublicStartupRoleIds = cache(
  async (q: string): Promise<StartupRoleTextMatches> => {
    try {
      return await loadPublicStartupRoleMatches(q);
    } catch (error) {
      console.error("[startups] jobs full-text search failed", error);
      return new Map();
    }
  },
);

function companyOpenRoles(
  rows: Array<{
    role: typeof startupRoles.$inferSelect;
    startupSlug: string;
    startupName: string;
    startupLogoUrl: string | null;
  }>,
): StartupRolePublic[] {
  return rows.flatMap((row) => {
    const role = toPublicRole(row.role, {
      slug: row.startupSlug,
      name: row.startupName,
      logoUrl: row.startupLogoUrl,
    });
    return role ? [role] : [];
  });
}

export async function listOpenStartupRolesForCompany(
  startupId: string,
): Promise<StartupRolePublic[]> {
  const where = and(
    eq(startupRoles.startupId, startupId),
    eq(startupRoles.status, "open"),
    eq(startups.status, "approved"),
  );
  try {
    const rows = await db
      .select({
        role: startupRoles,
        startupSlug: startups.slug,
        startupName: startups.name,
        startupLogoUrl: startups.logoUrl,
      })
      .from(startupRoles)
      .innerJoin(startups, eq(startupRoles.startupId, startups.id))
      .where(where)
      .orderBy(desc(startupRoles.fetchedAt));
    return companyOpenRoles(rows);
  } catch (error) {
    if (!isMissingIsAiColumn(error)) return [];
    try {
      const rows = await db
        .select({
          role: startupRoleColumnsWithoutIsAi,
          startupSlug: startups.slug,
          startupName: startups.name,
          startupLogoUrl: startups.logoUrl,
        })
        .from(startupRoles)
        .innerJoin(startups, eq(startupRoles.startupId, startups.id))
        .where(where)
        .orderBy(desc(startupRoles.fetchedAt));
      return companyOpenRoles(
        rows.map((row) => ({
          ...row,
          role: { ...row.role, isAi: null },
        })),
      );
    } catch {
      return [];
    }
  }
}

async function readPublicStartupRole(
  slug: string,
  omitIsAi: boolean,
): Promise<StartupRolePublic | null> {
  const [row] = omitIsAi
    ? (
        await db
          .select({
            role: startupRoleColumnsWithoutIsAi,
            startupSlug: startups.slug,
            startupName: startups.name,
            startupLogoUrl: startups.logoUrl,
            startupStatus: startups.status,
          })
          .from(startupRoles)
          .innerJoin(startups, eq(startupRoles.startupId, startups.id))
          .where(eq(startupRoles.slug, slug))
          .limit(1)
      ).map((found) => ({ ...found, role: { ...found.role, isAi: null } }))
    : await db
        .select({
          role: startupRoles,
          startupSlug: startups.slug,
          startupName: startups.name,
          startupLogoUrl: startups.logoUrl,
          startupStatus: startups.status,
        })
        .from(startupRoles)
        .innerJoin(startups, eq(startupRoles.startupId, startups.id))
        .where(eq(startupRoles.slug, slug))
        .limit(1);
  if (row?.startupStatus !== "approved") return null;
  if (row.role.status === "pending_review") return null;
  return toPublicRole(row.role, {
    slug: row.startupSlug,
    name: row.startupName,
    logoUrl: row.startupLogoUrl,
  });
}

/** Throws when the role cannot be read; null means there is none. */
export async function loadPublicStartupRoleBySlug(
  slug: string,
): Promise<StartupRolePublic | null> {
  const parsed = parseStartupSlug(slug);
  if (!parsed) return null;
  try {
    return await readPublicStartupRole(parsed, false);
  } catch (error) {
    if (!isMissingIsAiColumn(error)) throw error;
    return readPublicStartupRole(parsed, true);
  }
}

export async function findPublicStartupRoleBySlug(
  slug: string,
): Promise<StartupRolePublic | null> {
  try {
    return await loadPublicStartupRoleBySlug(slug);
  } catch {
    return null;
  }
}

/**
 * Open role paths for the sitemap. Thin descriptions and titles rejected by
 * the #438 filter are omitted. The job page uses the same `isNoindexOpenJob`
 * check. Closed roles are already excluded by status.
 *
 * Descriptions together are tens of megabytes, so this loads lengths only.
 * The stored text is fetched for the small band whose length can still cross
 * 200 characters after sanitize. A failure of that second read drops the band,
 * and leaves every other open role in the sitemap.
 */
export async function listOpenStartupRoleSlugs(): Promise<string[]> {
  try {
    const rows = await db
      .select({
        slug: startupRoles.slug,
        title: startupRoles.title,
        rawChars: sql<number>`char_length(coalesce(${startupRoles.descriptionText}, ''))::int`,
        nonWsChars: sql<number>`char_length(regexp_replace(regexp_replace(coalesce(${startupRoles.descriptionText}, ''), ${`[${OPEN_JOB_JS_WHITESPACE}]`}, '', 'g'), ${OPEN_JOB_NON_BMP_PATTERN}, '', 'g'))::int`,
      })
      .from(startupRoles)
      .innerJoin(startups, eq(startupRoles.startupId, startups.id))
      .where(
        and(eq(startups.status, "approved"), eq(startupRoles.status, "open")),
      );
    const bandSlugs = rows.flatMap((row) => {
      const slug = parseStartupSlug(row.slug);
      if (!slug) return [];
      return openJobSitemapNeedsBody({
        rawChars: asFiniteCount(row.rawChars),
        nonWsChars: asFiniteCount(row.nonWsChars),
      })
        ? [slug]
        : [];
    });
    const bodies = await listSitemapRoleDescriptionBodies(bandSlugs);
    return rows.flatMap((row) => {
      const slug = parseStartupSlug(row.slug);
      if (!slug) return [];
      const rawChars = asFiniteCount(row.rawChars);
      const nonWsChars = asFiniteCount(row.nonWsChars);
      const descriptionText = openJobSitemapDescription({
        rawChars,
        nonWsChars,
        body: bodies.get(slug),
      });
      if (isNoindexOpenJob({ title: row.title, descriptionText })) return [];
      return [slug];
    });
  } catch {
    return [];
  }
}

/**
 * Band slugs only. An empty list skips the query. A failure returns an empty
 * map so those roles stay out of the sitemap instead of dropping every role.
 */
async function listSitemapRoleDescriptionBodies(
  slugs: readonly string[],
): Promise<Map<string, string | null>> {
  if (slugs.length === 0) return new Map();
  try {
    const rows = await db
      .select({
        slug: startupRoles.slug,
        descriptionText: startupRoles.descriptionText,
      })
      .from(startupRoles)
      .where(inArray(startupRoles.slug, [...slugs]));
    return new Map(
      rows.flatMap((row) => {
        const slug = parseStartupSlug(row.slug);
        return slug ? [[slug, row.descriptionText] as const] : [];
      }),
    );
  } catch {
    return new Map();
  }
}
