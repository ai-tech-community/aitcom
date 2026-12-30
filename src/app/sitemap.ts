import type { MetadataRoute } from "next";
import type { Where } from "payload";
import { awesomeDirectorySitemapPaths } from "@/lib/investigations/awesome-ai-oss";
import {
  INVESTIGATIONS_PATH,
  mergeFacilitySitemap,
} from "@/lib/investigations/datacenter-facilities";
import { filterStartupSitemapPaths } from "@/lib/investigations/startup-url-policy";
import {
  startupDirectorySitemapPaths,
  startupProfileSitemapPaths,
} from "@/lib/investigations/startups";
import { routing } from "@/i18n/routing";
import { absoluteLocaleUrl } from "@/lib/metadata";
import { PORTFOLIOS_HREF } from "@/lib/portfolio-routes";
import { isUnlistedNewsGamePath } from "@/lib/news/indexability";
import { publicArticleWhere } from "@/server/articles/public-articles";
import {
  HUB_FORUM_PATH,
  forumThreadSitemapPath,
} from "@/server/communities/forum-scope";
import { communityContentReadableWhere } from "@/server/communities/content-visibility";
import { publishedEventsVisibleWhere } from "@/lib/events/public-event-access";
import {
  docBelongsToHiddenCommunity,
  sitemapCommunityRules,
  withoutHiddenCommunityUrls,
} from "@/server/communities/sitemap-exclusions";
import { getPayloadClient } from "@/server/payload";

// Time-based ISR instead of force-dynamic: a sitemap does not need to be
// live-fresh on every crawl. force-dynamic + three sequential Payload
// finds against Neon meant every Googlebot/manual hit was a cold-capable
// serverless invocation with no cache (production always sent
// `x-vercel-cache: MISS` + `max-age=0`). Any transient pg/Neon error
// then 500'd the whole route because nothing was caught.
export const revalidate = 3600;

// /news (weekly board included), story pages, /news/stories/contribute,
// contribution-badge shares, claim URLs, and per-week query URLs stay out.
// Those routes are noindex. A claim is a POST, not a URL.
const STATIC_PAGES = [
  "",
  "/events",
  "/blog",
  HUB_FORUM_PATH,
  "/members",
  PORTFOLIOS_HREF,
  "/sponsors",
  "/jobs",
  "/agents",
  "/ideas",
  "/about",
  "/developers",
  "/contact",
  "/privacy",
  "/terms",
  "/setup",
  "/join",
  "/guides/register-agent-mcp",
  "/guides/mcp-registry-vs-community-hub",
  "/guides/agent-ready-community",
  INVESTIGATIONS_PATH,
  "/investigations/awesome-ai-oss",
  "/investigations/awesome-ai-oss/insights",
  "/startups",
  "/startups/insights",
  "/startups/ai-tools-list",
  "/roles",
] as const;

type SitemapDoc = {
  slug?: string | null;
  status?: string | null;
  communityId?: string | null;
  updatedAt?: string | Date | null;
};

type SitemapClient = Pick<Awaited<ReturnType<typeof getPayloadClient>>, "find">;

function safeDate(value: string | Date | null | undefined): Date | undefined {
  if (value == null || value === "") return undefined;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

const RETIRED_SITEMAP_SECTIONS = ["benchmark", "challenges", "impact"] as const;

/** True for `/en/benchmark` (and subpaths) and the same paths in other locales. */
export function isRetiredSectionSitemapUrl(url: string): boolean {
  let pathname = url;
  try {
    pathname = new URL(url).pathname;
  } catch {
    return false;
  }
  const locales = routing.locales.join("|");
  const section = new RegExp(`^/(?:${locales})/([^/]+)`).exec(pathname)?.[1];
  return (
    section != null &&
    (RETIRED_SITEMAP_SECTIONS as readonly string[]).includes(section)
  );
}

export function withoutRetiredSectionUrls(
  entries: MetadataRoute.Sitemap,
): MetadataRoute.Sitemap {
  return entries.filter((entry) => {
    if (isRetiredSectionSitemapUrl(entry.url)) return false;
    const languages = entry.alternates?.languages;
    if (!languages) return true;
    return Object.values(languages).every(
      (value) =>
        typeof value !== "string" || !isRetiredSectionSitemapUrl(value),
    );
  });
}

function localeEntries(
  path: string,
  lastModified?: Date,
): MetadataRoute.Sitemap[number] {
  return {
    url: absoluteLocaleUrl("en", path),
    ...(lastModified ? { lastModified } : {}),
    alternates: {
      languages: Object.fromEntries(
        routing.locales.map((locale) => [
          locale,
          absoluteLocaleUrl(locale, path),
        ]),
      ),
    },
  };
}

function uniqueLocaleEntries(
  paths: readonly string[],
  updatedAtByPath: ReadonlyMap<string, Date> = new Map(),
): MetadataRoute.Sitemap {
  const seen = new Set<string>();
  const entries: MetadataRoute.Sitemap = [];
  for (const path of paths) {
    if (seen.has(path)) continue;
    seen.add(path);
    entries.push(localeEntries(path, safeDate(updatedAtByPath.get(path))));
  }
  return entries;
}

/**
 * Published events a guest may see. Discovered (Luma) events are "scheduled
 * around, not attended through" (CONTEXT.md [[discovered-event]]) — omit
 * them from the public sitemap; they stay in the conflict corpus.
 * When visibility is unknown, keep only events with no community. Otherwise
 * drop events of private, unlisted, or invite-only communities and keep
 * unscoped events. Cancelled events are not published, and a returned
 * cancelled row is dropped again below.
 */
function publishedEventsWhere(
  hiddenCommunityIds: readonly string[] | null,
): Where {
  return publishedEventsVisibleWhere(hiddenCommunityIds);
}

function docsFromSettled(
  result: PromiseSettledResult<{ docs: SitemapDoc[] }>,
  collection: string,
): SitemapDoc[] {
  if (result.status === "fulfilled") {
    return result.value.docs ?? [];
  }
  console.error(`[sitemap] ${collection} query failed`, result.reason);
  return [];
}

async function defaultCommunitySlugById(): Promise<
  ReadonlyMap<string, string>
> {
  try {
    const { isNull } = await import("drizzle-orm");
    const { db } = await import("@/server/db");
    const { communities } = await import("@/server/db/schema");
    const rows = await db
      .select({ id: communities.id, slug: communities.slug })
      .from(communities)
      .where(isNull(communities.deletedAt));
    return new Map(rows.map((row) => [row.id, row.slug]));
  } catch (error) {
    console.error("[sitemap] community slug lookup failed", error);
    return new Map();
  }
}

/**
 * Slugs of the live communities on the public directory: listed ones that
 * have started, and the Hub (`publicDirectoryCommunitySql`). Their front
 * pages are listed, a private one's too (ADR-0050).
 */
async function defaultDirectoryCommunitySlugs(): Promise<string[]> {
  const { db } = await import("@/server/db");
  const { directoryCommunitySlugs } =
    await import("@/server/communities/content-visibility-queries");
  return directoryCommunitySlugs(db);
}

/**
 * Communities whose inside pages stay out: a signed-out visitor may not
 * read them (ADR-0030), or the community has not started, and its pages
 * answer `noindex` (ADR-0050).
 */
async function defaultHiddenCommunityIds(): Promise<string[]> {
  const { db } = await import("@/server/db");
  const { hiddenContentCommunityIds } =
    await import("@/server/communities/content-visibility-queries");
  const { unstartedCommunityIds } =
    await import("@/server/communities/community-discovery");
  const [hidden, unstarted] = await Promise.all([
    hiddenContentCommunityIds(db, null),
    unstartedCommunityIds(db),
  ]);
  return [...new Set([...hidden, ...unstarted])];
}

/** Communities whose events a signed-out visitor may not see. */
async function defaultHiddenEventCommunityIds(): Promise<string[]> {
  const { db } = await import("@/server/db");
  const { hiddenEventCommunityIds } =
    await import("@/server/events/public-event-access");
  return hiddenEventCommunityIds(db, null);
}

/** `updated_at` for startup profiles and open roles, keyed by public path. */
async function defaultPathUpdatedAt(): Promise<ReadonlyMap<string, Date>> {
  try {
    const { listSitemapContentUpdatedAt } =
      await import("@/server/startups/sitemap-updated-at");
    return await listSitemapContentUpdatedAt();
  } catch (error) {
    console.error("[sitemap] content lastmod lookup failed", error);
    return new Map();
  }
}

async function defaultAwesomePagePaths(): Promise<string[]> {
  try {
    const { listApprovedPublicCards } =
      await import("@/server/awesome-ai-oss/queries");
    const cards = await listApprovedPublicCards();
    return awesomeDirectorySitemapPaths(cards.length);
  } catch (error) {
    console.error("[sitemap] awesome directory page lookup failed", error);
    return [];
  }
}

async function defaultStartupPagePaths(): Promise<string[]> {
  try {
    const {
      listedPublicStartupCount,
      listApprovedPublicStartupSlugs,
      listOpenStartupRoleSlugs,
    } = await import("@/server/startups/queries");
    const { startupRoleSitemapPaths } =
      await import("@/lib/investigations/startup-roles");
    const listed = await listedPublicStartupCount();
    const slugs = await listApprovedPublicStartupSlugs();
    const roleSlugs = await listOpenStartupRoleSlugs();
    return filterStartupSitemapPaths([
      ...startupDirectorySitemapPaths(listed),
      ...startupProfileSitemapPaths(slugs),
      ...startupRoleSitemapPaths(roleSlugs),
    ]);
  } catch (error) {
    console.error("[sitemap] startups directory page lookup failed", error);
    return [];
  }
}

/**
 * Magazine URLs a signed-out visitor may open (public issues only). Like
 * every entry here it is cached for the revalidate window above, so a
 * visibility change may take that long to leave the sitemap; the pages
 * themselves answer 404 on the next request (ADR-0042).
 */
async function defaultDatacenterFacilityPages(): Promise<
  { path: string; updatedAt: Date }[]
> {
  try {
    const { listDatacenterFacilitySitemapEntries } =
      await import("@/server/datacenters/facility-sitemap");
    return await listDatacenterFacilitySitemapEntries();
  } catch (error) {
    console.error("[sitemap] datacenter facility lookup failed", error);
    return [];
  }
}

async function defaultMagazinePaths(): Promise<string[]> {
  const { db } = await import("@/server/db");
  const { magazineSitemapPaths } =
    await import("@/server/magazines/sitemap-paths");
  return magazineSitemapPaths({ db, payload: await getPayloadClient() });
}

export async function buildSitemapEntries(
  getClient: () => Promise<SitemapClient> = getPayloadClient,
  getCommunitySlugById: () => Promise<
    ReadonlyMap<string, string>
  > = defaultCommunitySlugById,
  getAwesomePagePaths: () => Promise<string[]> = defaultAwesomePagePaths,
  getStartupPagePaths: () => Promise<string[]> = defaultStartupPagePaths,
  getHiddenCommunityIds: () => Promise<
    readonly string[]
  > = defaultHiddenCommunityIds,
  getPathUpdatedAt: () => Promise<
    ReadonlyMap<string, Date>
  > = defaultPathUpdatedAt,
  getMagazinePaths: () => Promise<string[]> = defaultMagazinePaths,
  getHiddenEventCommunityIds: () => Promise<
    readonly string[]
  > = defaultHiddenEventCommunityIds,
  getDatacenterFacilityPages: () => Promise<
    readonly { path: string; updatedAt?: Date }[]
  > = defaultDatacenterFacilityPages,
  getDirectoryCommunitySlugs: () => Promise<
    readonly string[]
  > = defaultDirectoryCommunitySlugs,
): Promise<MetadataRoute.Sitemap> {
  let awesomePagePaths: string[] = [];
  try {
    awesomePagePaths = await getAwesomePagePaths();
  } catch (error) {
    console.error("[sitemap] awesome directory page lookup failed", error);
  }
  let startupPagePaths: string[] = [];
  try {
    startupPagePaths = filterStartupSitemapPaths(await getStartupPagePaths());
  } catch (error) {
    console.error("[sitemap] startups directory page lookup failed", error);
    startupPagePaths = [];
  }

  let updatedAtByPath: ReadonlyMap<string, Date> = new Map();
  try {
    updatedAtByPath = await getPathUpdatedAt();
  } catch (error) {
    console.error("[sitemap] content lastmod lookup failed", error);
  }

  let facilityPages: readonly { path: string; updatedAt?: Date }[] = [];
  try {
    facilityPages = await getDatacenterFacilityPages();
  } catch (error) {
    console.error("[sitemap] datacenter facility lookup failed", error);
  }
  const facilities = mergeFacilitySitemap(facilityPages, updatedAtByPath);

  const staticEntries = uniqueLocaleEntries(
    [
      ...STATIC_PAGES,
      ...awesomePagePaths,
      ...startupPagePaths,
      ...facilities.paths,
    ],
    facilities.updatedAtByPath,
  );

  let payload: SitemapClient;
  try {
    payload = await getClient();
  } catch (error) {
    console.error(
      "[sitemap] payload client init failed; returning static entries only",
      error,
    );
    return staticEntries;
  }

  // Fail closed for forum threads: if we cannot tell which communities are
  // members-only, list no community threads. Events use their own lookup
  // below and fail closed only when that lookup throws.
  let hiddenCommunityIds: readonly string[] | null = null;
  try {
    hiddenCommunityIds = await getHiddenCommunityIds();
  } catch (error) {
    console.error("[sitemap] hidden community lookup failed", error);
  }

  // Events use a wider gate than forum threads: invite-only as well as
  // unlisted. A failed lookup fails closed (no community events).
  let hiddenEventCommunityIds: readonly string[] | null = null;
  try {
    const eventHidden = await getHiddenEventCommunityIds();
    hiddenEventCommunityIds =
      hiddenCommunityIds === null
        ? eventHidden
        : [...new Set([...hiddenCommunityIds, ...eventHidden])];
  } catch (error) {
    console.error("[sitemap] hidden event community lookup failed", error);
  }

  const [eventsResult, articlesResult, threadsResult, magazineResult] =
    await Promise.allSettled([
      payload.find({
        collection: "events",
        where: publishedEventsWhere(hiddenEventCommunityIds),
        limit: 1000,
        depth: 0,
      }),
      // The blog rule: magazine articles are listed under their issue.
      payload.find({
        collection: "articles",
        where: publicArticleWhere(),
        limit: 1000,
        depth: 0,
      }),
      hiddenCommunityIds === null
        ? Promise.resolve({ docs: [] })
        : payload.find({
            collection: "forum-threads",
            where:
              communityContentReadableWhere(hiddenCommunityIds) ?? undefined,
            limit: 1000,
            depth: 0,
          }),
      getMagazinePaths(),
    ]);

  let communitySlugById: ReadonlyMap<string, string> = new Map();
  try {
    communitySlugById = await getCommunitySlugById();
  } catch (error) {
    console.error("[sitemap] community slug lookup failed", error);
  }

  const visible = (doc: SitemapDoc) =>
    !docBelongsToHiddenCommunity(doc.communityId, hiddenCommunityIds);

  const eventEntries = docsFromSettled(eventsResult, "events")
    .filter((event) => event.status !== "cancelled")
    .filter(
      (event) =>
        !docBelongsToHiddenCommunity(
          event.communityId,
          hiddenEventCommunityIds,
        ),
    )
    .map((event) =>
      localeEntries(`/events/${event.slug}`, safeDate(event.updatedAt)),
    );
  const articleEntries = docsFromSettled(articlesResult, "articles")
    .filter(visible)
    .map((article) =>
      localeEntries(`/blog/${article.slug}`, safeDate(article.updatedAt)),
    );

  let magazinePaths: string[] = [];
  if (magazineResult.status === "fulfilled") {
    magazinePaths = magazineResult.value;
  } else {
    console.error(
      "[sitemap] magazine path lookup failed",
      magazineResult.reason,
    );
  }
  const magazineEntries = uniqueLocaleEntries(magazinePaths);

  const threadEntries = docsFromSettled(threadsResult, "forum-threads")
    .filter(visible)
    .flatMap((thread) => {
      const path = forumThreadSitemapPath(thread, communitySlugById);
      return path ? [localeEntries(path, safeDate(thread.updatedAt))] : [];
    });

  // A listed community's front page is listed, a private one's too; an
  // unlisted one's is not. Pages inside a members-only community are not,
  // in any locale. Event URLs do not carry the slug; those are dropped
  // above by community id. A failed directory lookup lists no front page.
  let directorySlugs: ReadonlySet<string> | null = null;
  try {
    directorySlugs = new Set(await getDirectoryCommunitySlugs());
  } catch (error) {
    console.error("[sitemap] directory community lookup failed", error);
  }
  const communityEntries = uniqueLocaleEntries(
    [...(directorySlugs ?? [])].map((slug) => `/communities/${slug}`),
  );
  const communityRules = sitemapCommunityRules(
    communitySlugById,
    hiddenCommunityIds ?? [],
    directorySlugs,
  );

  return withoutRetiredSectionUrls(
    withoutHiddenCommunityUrls(
      [
        ...staticEntries,
        ...eventEntries,
        ...articleEntries,
        ...magazineEntries,
        ...communityEntries,
        ...threadEntries,
      ],
      communityRules,
    ).filter((entry) => !isUnlistedNewsGamePath(entry.url)),
  );
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  return buildSitemapEntries();
}
