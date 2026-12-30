import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/server/payload", () => ({
  getPayloadClient: vi.fn(),
}));

// The default hidden-community lookup must never reach a real database here.
vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/communities/content-visibility-queries", () => ({
  hiddenContentCommunityIds: vi.fn(async () => []),
}));
vi.mock("@/server/communities/community-discovery", () => ({
  unstartedCommunityIds: vi.fn(async () => []),
}));
vi.mock("@/server/events/public-event-access", () => ({
  hiddenEventCommunityIds: vi.fn(async () => []),
}));

import { isUnlistedNewsGamePath } from "@/lib/news/indexability";
import { publicArticleWhere } from "@/server/articles/public-articles";
import { getPayloadClient } from "@/server/payload";
import * as sitemapModule from "./sitemap";
import {
  buildSitemapEntries,
  isRetiredSectionSitemapUrl,
  withoutRetiredSectionUrls,
} from "./sitemap";

const mockGetPayloadClient = vi.mocked(getPayloadClient);

const STATIC_PATHS = [
  "/",
  "/events",
  "/blog",
  "/communities/ait/forum",
  "/members",
  "/portfolio",
  "/sponsors",
  "/jobs",
  "/agents",
  "/ideas",
  "/privacy",
  "/about",
  "/developers",
  "/contact",
  "/terms",
  "/setup",
  "/join",
  "/guides/register-agent-mcp",
  "/guides/mcp-registry-vs-community-hub",
  "/guides/agent-ready-community",
  "/investigations",
  "/investigations/awesome-ai-oss",
  "/investigations/awesome-ai-oss/insights",
  "/startups",
  "/startups/insights",
  "/startups/ai-tools-list",
  "/roles",
] as const;

function urlsOf(entries: Awaited<ReturnType<typeof buildSitemapEntries>>) {
  return entries.map((entry) => entry.url);
}

function localeFor(path: string) {
  const suffix = path === "/" ? "" : path;
  return {
    url: `https://www.aitcommunity.org/en${suffix}`,
    languages: {
      en: `https://www.aitcommunity.org/en${suffix}`,
      nl: `https://www.aitcommunity.org/nl${suffix}`,
      fr: `https://www.aitcommunity.org/fr${suffix}`,
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, "error").mockImplementation(() => undefined);
});

describe("sitemap cache policy", () => {
  it("uses hourly ISR instead of force-dynamic", () => {
    expect(sitemapModule.revalidate).toBe(3600);
    expect((sitemapModule as { dynamic?: string }).dynamic).toBeUndefined();
  });
});

describe("buildSitemapEntries", () => {
  it("includes static pages plus published collections with locale alternates", async () => {
    const find = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === "events") {
        return {
          docs: [{ slug: "ai-night", updatedAt: "2026-04-01T12:00:00.000Z" }],
        };
      }
      if (collection === "articles") {
        return {
          docs: [{ slug: "hello", updatedAt: "2026-04-02T12:00:00.000Z" }],
        };
      }
      if (collection === "forum-threads") {
        return {
          docs: [
            { slug: "intro", updatedAt: "2026-04-03T12:00:00.000Z" },
            {
              slug: "welcome-start-here-hub-join-guides-1788790840883",
              communityId: null,
              updatedAt: "2026-09-07T14:20:40.897Z",
            },
            {
              slug: "tesst-1780215061668",
              communityId: "nl-community-id",
              updatedAt: "2026-04-04T12:00:00.000Z",
            },
          ],
        };
      }
      throw new Error(`unexpected collection ${collection}`);
    });
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);

    const entries = await buildSitemapEntries(
      undefined,
      async () => new Map([["nl-community-id", "ait-community-netherlands"]]),
      async () => [],
    );
    const urls = urlsOf(entries);

    for (const path of STATIC_PATHS) {
      const loc = localeFor(path);
      expect(urls).toContain(loc.url);
      const entry = entries.find((item) => item.url === loc.url);
      expect(entry?.alternates?.languages).toEqual(loc.languages);
    }

    expect(urls).toContain("https://www.aitcommunity.org/en/events/ai-night");
    expect(urls).toContain("https://www.aitcommunity.org/en/blog/hello");
    expect(urls).toContain(
      "https://www.aitcommunity.org/en/communities/ait/forum/intro",
    );
    expect(urls).toContain(
      "https://www.aitcommunity.org/en/communities/ait/forum/welcome-start-here-hub-join-guides-1788790840883",
    );
    expect(urls).toContain(
      "https://www.aitcommunity.org/en/communities/ait-community-netherlands/forum/tesst-1780215061668",
    );
    expect(urls).not.toContain(
      "https://www.aitcommunity.org/en/community/intro",
    );
    expect(urls).not.toContain("https://www.aitcommunity.org/en/community");
    expect(
      entries.find(
        (item) =>
          item.url === "https://www.aitcommunity.org/en/events/ai-night",
      )?.alternates?.languages,
    ).toEqual({
      en: "https://www.aitcommunity.org/en/events/ai-night",
      nl: "https://www.aitcommunity.org/nl/events/ai-night",
      fr: "https://www.aitcommunity.org/fr/events/ai-night",
    });

    const eventQuery = find.mock.calls.find(
      (call) => call[0]?.collection === "events",
    )?.[0];
    expect(eventQuery).toMatchObject({
      collection: "events",
      where: {
        status: { equals: "published" },
        discoverySource: { not_equals: "luma" },
      },
      limit: 1000,
      depth: 0,
    });
    expect(find).toHaveBeenCalledTimes(3);
  });

  it("keeps successful collections when one query rejects", async () => {
    const find = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === "events") {
        throw new Error("connection reset");
      }
      if (collection === "articles") {
        return {
          docs: [{ slug: "hello", updatedAt: "2026-04-02T12:00:00.000Z" }],
        };
      }
      return {
        docs: [{ slug: "intro", updatedAt: "2026-04-03T12:00:00.000Z" }],
      };
    });
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);

    const entries = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
    );
    const urls = urlsOf(entries);

    expect(urls).toContain("https://www.aitcommunity.org/en/blog/hello");
    expect(urls).toContain(
      "https://www.aitcommunity.org/en/communities/ait/forum/intro",
    );
    expect(urls).not.toContain(
      "https://www.aitcommunity.org/en/community/intro",
    );
    expect(urls).not.toContain("https://www.aitcommunity.org/en/community");
    expect(urls).not.toContain(
      "https://www.aitcommunity.org/en/events/ai-night",
    );
    expect(urls).toContain("https://www.aitcommunity.org/en");
    expect(console.error).toHaveBeenCalledWith(
      "[sitemap] events query failed",
      expect.any(Error),
    );
  });

  it("does not list /collectors", async () => {
    mockGetPayloadClient.mockRejectedValue(new Error("skip collections"));

    const entries = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
      async () => [],
    );

    expect(
      urlsOf(entries).filter((url) => url.includes("/collectors")),
    ).toEqual([]);
  });

  it("returns static pages when payload init fails", async () => {
    mockGetPayloadClient.mockRejectedValue(new Error("too many clients"));

    const entries = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
      async () => [],
    );
    const urls = urlsOf(entries);

    expect(urls).toContain("https://www.aitcommunity.org/en");
    expect(urls).toContain("https://www.aitcommunity.org/en/events");
    expect(
      urls.filter(
        (url) =>
          /\/en\/(events|blog)\/.+/.test(url) ||
          /\/en\/community\/.+/.test(url) ||
          /\/en\/communities\/[^/]+\/forum\/.+/.test(url),
      ),
    ).toEqual([]);
    expect(entries).toHaveLength(STATIC_PATHS.length);
    expect(console.error).toHaveBeenCalledWith(
      "[sitemap] payload client init failed; returning static entries only",
      expect.any(Error),
    );
  });

  it("does not throw when a collection lastModified is unparseable", async () => {
    const find = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === "events") {
        return { docs: [{ slug: "broken", updatedAt: "not-a-date" }] };
      }
      return { docs: [] };
    });
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);

    const entries = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
    );
    const event = entries.find(
      (item) => item.url === "https://www.aitcommunity.org/en/events/broken",
    );
    expect(event).toBeDefined();
    expect(event?.lastModified).toBeUndefined();
  });

  it("includes Startups Directory and Insights even below the promo count", async () => {
    mockGetPayloadClient.mockRejectedValue(new Error("skip collections"));

    const staticOnly = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
      async () => [],
    );
    const staticUrls = urlsOf(staticOnly);
    expect(staticUrls).toContain("https://www.aitcommunity.org/en/startups");
    expect(staticUrls).toContain(
      "https://www.aitcommunity.org/en/startups/insights",
    );
    expect(staticUrls).toContain("https://www.aitcommunity.org/en/jobs");
    expect(staticUrls).not.toContain(
      "https://www.aitcommunity.org/en/startups/jobs",
    );
    expect(staticUrls).not.toContain("https://www.aitcommunity.org/en/news");
    expect(staticUrls).not.toContain("https://www.aitcommunity.org/nl/news");
    expect(staticUrls).not.toContain(
      "https://www.aitcommunity.org/en/news/stories",
    );
    expect(staticUrls).not.toContain(
      "https://www.aitcommunity.org/en/news/stories/contribute",
    );
    expect(staticUrls).not.toContain(
      "https://www.aitcommunity.org/en/news/stories/drafts",
    );
    expect(staticUrls).not.toContain(
      "https://www.aitcommunity.org/en/news/stories/drafts/f79b8204-0a7a-485a-82c9-a2a072034eab",
    );
    expect(staticUrls).not.toContain(
      "https://www.aitcommunity.org/nl/news/stories/contribute",
    );
    expect(staticUrls).not.toContain(
      "https://www.aitcommunity.org/en/news?week=2026-10-12",
    );
    expect(staticUrls).not.toContain(
      "https://www.aitcommunity.org/en/members/ada/badges/news_first_scoop",
    );
    expect(staticUrls).not.toContain(
      "https://www.aitcommunity.org/en/news/stories/claim/eu-ai-act",
    );
    expect(staticUrls.every((url) => !isUnlistedNewsGamePath(url))).toBe(true);

    const indexed = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
      async () => [
        "/startups",
        "/startups/insights",
        "/startups?page=2",
        "/startups/cursor-anysphere",
      ],
    );
    const indexedUrls = urlsOf(indexed);
    expect(indexedUrls).toContain("https://www.aitcommunity.org/en/startups");
    expect(indexedUrls).toContain(
      "https://www.aitcommunity.org/en/startups/insights",
    );
    expect(indexedUrls).toContain(
      "https://www.aitcommunity.org/en/startups?page=2",
    );
    expect(indexedUrls).toContain(
      "https://www.aitcommunity.org/en/startups/cursor-anysphere",
    );
    expect(
      indexedUrls.filter(
        (url) => url === "https://www.aitcommunity.org/en/startups",
      ),
    ).toHaveLength(1);
  });

  it("lists page 1 of the startup and awesome directories and no ?page= locs", async () => {
    mockGetPayloadClient.mockRejectedValue(new Error("skip collections"));
    const { startupDirectorySitemapPaths } =
      await import("@/lib/investigations/startups");
    const { awesomeDirectorySitemapPaths } =
      await import("@/lib/investigations/awesome-ai-oss");

    const startupPages = startupDirectorySitemapPaths(13041);
    const awesomePages = awesomeDirectorySitemapPaths(500);
    expect(startupPages).toEqual([]);
    expect(awesomePages).toEqual([]);

    const entries = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => awesomePages,
      async () => [...startupPages, "/startups/acme"],
    );
    const urls = urlsOf(entries);
    expect(urls.some((url) => url.includes("page="))).toBe(false);
    expect(urls).toContain("https://www.aitcommunity.org/en/startups");
    expect(urls).toContain(
      "https://www.aitcommunity.org/en/investigations/awesome-ai-oss",
    );
    expect(urls).toContain("https://www.aitcommunity.org/en/startups/acme");
    const profiles = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
      async () => [
        "/startups/acme",
        "/startups/navier-ai",
        "/investigations/startups/navier-ai",
        "/investigations/startups/acme",
        "/investigations/startups/ai-tools-list",
        "/investigations/startups/jobs/role-1",
      ],
    );
    const profileUrls = urlsOf(profiles);
    expect(profileUrls).not.toContain(
      "https://www.aitcommunity.org/en/investigations/startups/navier-ai",
    );
    expect(profileUrls).toContain(
      "https://www.aitcommunity.org/en/startups/navier-ai",
    );
    expect(profileUrls).not.toContain(
      "https://www.aitcommunity.org/en/investigations/startups/acme",
    );
    expect(profileUrls).not.toContain(
      "https://www.aitcommunity.org/en/investigations/startups/ai-tools-list",
    );
    expect(profileUrls).not.toContain(
      "https://www.aitcommunity.org/en/investigations/startups/jobs/role-1",
    );
    expect(
      entries.find(
        (item) => item.url === "https://www.aitcommunity.org/en/startups",
      )?.alternates?.languages,
    ).toEqual({
      en: "https://www.aitcommunity.org/en/startups",
      nl: "https://www.aitcommunity.org/nl/startups",
      fr: "https://www.aitcommunity.org/fr/startups",
    });
  });
  it("asks Payload only for threads of publicly readable communities", async () => {
    const find = vi.fn(async (_args: { collection: string }) => ({
      docs: [],
    }));
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);

    await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
      async () => [],
      async () => ["unlisted-id"],
    );

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: "forum-threads",
        where: {
          or: [
            { communityId: { exists: false } },
            { communityId: { not_in: ["unlisted-id"] } },
          ],
        },
      }),
    );
  });

  it("omits a cancelled event even if the query returns one", async () => {
    const find = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === "events") {
        return {
          docs: [
            {
              slug: "still-on",
              status: "published",
              communityId: null,
              updatedAt: "2026-04-01",
            },
            {
              slug: "called-off",
              status: "cancelled",
              communityId: null,
              updatedAt: "2026-04-01",
            },
          ],
        };
      }
      return { docs: [] };
    });
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);

    const entries = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
      async () => [],
      async () => [],
    );
    const urls = urlsOf(entries);
    expect(urls).toContain("https://www.aitcommunity.org/en/events/still-on");
    expect(urls).not.toContain(
      "https://www.aitcommunity.org/en/events/called-off",
    );
  });

  it("omits events of a listed invite-only community that forum rules would keep", async () => {
    const find = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === "events") {
        return {
          docs: [
            {
              slug: "public-night",
              status: "published",
              communityId: "public-id",
              updatedAt: "2026-04-01",
            },
            {
              slug: "closed-night",
              status: "published",
              communityId: "invite-id",
              updatedAt: "2026-04-01",
            },
          ],
        };
      }
      return { docs: [] };
    });
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);

    const entries = await buildSitemapEntries(
      undefined,
      async () =>
        new Map([
          ["public-id", "builders"],
          ["invite-id", "closed-circle"],
        ]),
      async () => [],
      async () => [],
      async () => [],
      async () => new Map(),
      async () => [],
      async () => ["invite-id"],
    );
    const urls = urlsOf(entries);
    expect(urls).toContain(
      "https://www.aitcommunity.org/en/events/public-night",
    );
    expect(urls).not.toContain(
      "https://www.aitcommunity.org/en/events/closed-night",
    );
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: "events",
        where: {
          and: [
            {
              status: { equals: "published" },
              discoverySource: { not_equals: "luma" },
            },
            {
              or: [
                { communityId: { exists: false } },
                { communityId: { not_in: ["invite-id"] } },
              ],
            },
          ],
        },
      }),
    );
  });

  it("omits unlisted communities, their pages, threads, and events", async () => {
    const find = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === "events") {
        return {
          docs: [
            {
              slug: "public-night",
              communityId: null,
              updatedAt: "2026-04-01",
            },
            {
              slug: "xxx-meetup",
              communityId: "xxx-id",
              updatedAt: "2026-04-01",
            },
            {
              slug: "demo-day",
              communityId: "demo-id",
              updatedAt: "2026-04-01",
            },
            {
              slug: "nl-meetup",
              communityId: "nl-id",
              updatedAt: "2026-04-01",
            },
          ],
        };
      }
      if (collection === "articles") return { docs: [] };
      if (collection === "forum-threads") {
        return {
          docs: [
            {
              slug: "news-1774515507201",
              communityId: "demo-id",
              updatedAt: "2026-04-03",
            },
            {
              slug: "what-we-are-planning-for-the-new-community-1778970286390",
              communityId: "xxx-id",
              updatedAt: "2026-04-03",
            },
            {
              slug: "hello-neighbours",
              communityId: "nl-id",
              updatedAt: "2026-04-03",
            },
            { slug: "hub-intro", communityId: null, updatedAt: "2026-04-03" },
          ],
        };
      }
      throw new Error(`unexpected collection ${collection}`);
    });
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);

    const entries = await buildSitemapEntries(
      undefined,
      async () =>
        new Map([
          ["xxx-id", "xxx-ai"],
          ["demo-id", "demo-community"],
          ["nl-id", "ait-community-netherlands"],
        ]),
      async () => [],
      async () => [],
      async () => ["xxx-id", "demo-id"],
    );

    const urls = entries.flatMap((entry) => [
      entry.url,
      ...Object.values(entry.alternates?.languages ?? {}),
    ]);
    for (const url of urls) {
      expect(String(url)).not.toContain("/communities/xxx-ai");
      expect(String(url)).not.toContain("/communities/demo-community");
    }
    expect(urls).not.toContain(
      "https://www.aitcommunity.org/en/events/xxx-meetup",
    );
    expect(urls).not.toContain(
      "https://www.aitcommunity.org/nl/events/demo-day",
    );
    expect(urls).toContain(
      "https://www.aitcommunity.org/en/events/public-night",
    );
    expect(urls).toContain("https://www.aitcommunity.org/en/events/nl-meetup");
    expect(urls).toContain(
      "https://www.aitcommunity.org/en/communities/ait-community-netherlands/forum/hello-neighbours",
    );
    expect(urls).toContain(
      "https://www.aitcommunity.org/nl/communities/ait/forum/hub-intro",
    );
    expect(urls).toContain(
      "https://www.aitcommunity.org/en/communities/ait/forum",
    );

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: "events",
        where: {
          and: [
            {
              status: { equals: "published" },
              discoverySource: { not_equals: "luma" },
            },
            {
              or: [
                { communityId: { exists: false } },
                { communityId: { not_in: ["xxx-id", "demo-id"] } },
              ],
            },
          ],
        },
      }),
    );
    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: "forum-threads",
        where: {
          or: [
            { communityId: { exists: false } },
            { communityId: { not_in: ["xxx-id", "demo-id"] } },
          ],
        },
      }),
    );
  });

  it("lists a listed community's front page, even a private one, but only public threads", async () => {
    const find = vi.fn(async ({ collection }: { collection: string }) => {
      if (collection === "forum-threads") {
        return {
          docs: [
            // A row the content rule should already have filtered out:
            // the slug rule must still drop it.
            {
              slug: "closed-plans",
              communityId: "closed-id",
              updatedAt: "2026-04-03",
            },
            {
              slug: "hello-neighbours",
              communityId: "nl-id",
              updatedAt: "2026-04-03",
            },
          ],
        };
      }
      return { docs: [] };
    });
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);

    const entries = await buildSitemapEntries(
      undefined,
      async () =>
        new Map([
          ["closed-id", "closed-circle"],
          ["nl-id", "ait-community-netherlands"],
          ["xxx-id", "xxx-ai"],
          ["hub-id", "ait"],
        ]),
      async () => [],
      async () => [],
      // Content rule: the private and the unlisted community are hidden.
      async () => ["closed-id", "xxx-id"],
      undefined,
      async () => [],
      async () => [],
      async () => [],
      // Listing rule: the directory shows the private one, not the unlisted.
      async () => ["closed-circle", "ait-community-netherlands", "ait"],
    );
    const urls = entries.flatMap((entry) => [
      entry.url,
      ...Object.values(entry.alternates?.languages ?? {}),
    ]);

    for (const slug of ["closed-circle", "ait-community-netherlands", "ait"]) {
      const loc = localeFor(`/communities/${slug}`);
      expect(urls).toContain(loc.url);
      const entry = entries.find((item) => item.url === loc.url);
      expect(entry?.alternates?.languages).toEqual(loc.languages);
    }
    expect(urls).toContain(
      "https://www.aitcommunity.org/en/communities/ait-community-netherlands/forum/hello-neighbours",
    );
    for (const url of urls) {
      expect(String(url)).not.toContain("/communities/closed-circle/");
      expect(String(url)).not.toContain("/communities/xxx-ai");
    }
  });

  it("lists no community front page when the directory lookup fails", async () => {
    mockGetPayloadClient.mockResolvedValue({
      find: vi.fn(async () => ({ docs: [] })),
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);
    const entries = await buildSitemapEntries(
      undefined,
      async () => new Map([["nl-id", "ait-community-netherlands"]]),
      async () => [],
      async () => [],
      async () => [],
      undefined,
      async () => [],
      async () => [],
      async () => [],
      async () => {
        throw new Error("directory down");
      },
    );
    expect(urlsOf(entries)).not.toContain(
      "https://www.aitcommunity.org/en/communities/ait-community-netherlands",
    );
    expect(console.error).toHaveBeenCalledWith(
      "[sitemap] directory community lookup failed",
      expect.any(Error),
    );
  });

  it("lists no threads when the hidden-community lookup fails", async () => {
    const find = vi.fn(async ({ collection }: { collection: string }) => ({
      docs:
        collection === "forum-threads"
          ? [{ slug: "secret", updatedAt: "2026-04-03T12:00:00.000Z" }]
          : [],
    }));
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);

    const entries = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
      async () => [],
      async () => {
        throw new Error("db down");
      },
    );

    expect(find).not.toHaveBeenCalledWith(
      expect.objectContaining({ collection: "forum-threads" }),
    );
    expect(urlsOf(entries).some((url) => url.includes("/forum/secret"))).toBe(
      false,
    );
  });

  it("omits benchmark, challenges, and impact in every locale", async () => {
    const find = vi.fn(async () => ({ docs: [] }));
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);

    const entries = await buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
      async () => [],
    );

    for (const entry of entries) {
      expect(isRetiredSectionSitemapUrl(entry.url)).toBe(false);
      for (const alternate of Object.values(
        entry.alternates?.languages ?? {},
      )) {
        if (typeof alternate === "string") {
          expect(isRetiredSectionSitemapUrl(alternate)).toBe(false);
        }
      }
    }
  });
});

describe("magazine entries", () => {
  function clientWithArticles(docs: unknown[] = []) {
    const find = vi.fn(async ({ collection }: { collection: string }) => ({
      docs: collection === "articles" ? docs : [],
    }));
    mockGetPayloadClient.mockResolvedValue({
      find,
    } as unknown as Awaited<ReturnType<typeof getPayloadClient>>);
    return find;
  }

  function withMagazinePaths(getMagazinePaths: () => Promise<string[]>) {
    return buildSitemapEntries(
      undefined,
      async () => new Map(),
      async () => [],
      async () => [],
      async () => [],
      async () => new Map(),
      getMagazinePaths,
    );
  }

  it("lists magazine paths from the injected source", async () => {
    clientWithArticles();
    const paths = [
      "/magazines",
      "/magazines/agents-weekly",
      "/magazines/agents-weekly/issue-1",
      "/magazines/agents-weekly/issue-1/why-evals",
    ];

    const entries = await withMagazinePaths(async () => paths);

    for (const path of paths) {
      const loc = localeFor(path);
      const entry = entries.find((item) => item.url === loc.url);
      expect(entry?.alternates?.languages).toEqual(loc.languages);
    }
  });

  it("magazine path lookup failure still returns the other entries", async () => {
    clientWithArticles([{ slug: "hello" }]);

    const entries = await withMagazinePaths(async () => {
      throw new Error("db down");
    });
    const urls = urlsOf(entries);

    expect(urls).toContain("https://www.aitcommunity.org/en/blog/hello");
    expect(urls).toContain("https://www.aitcommunity.org/en/events");
    expect(urls.some((url) => url.includes("/magazines"))).toBe(false);
    expect(console.error).toHaveBeenCalledWith(
      "[sitemap] magazine path lookup failed",
      expect.any(Error),
    );
  });

  it("uses the public article rule for /blog entries", async () => {
    const find = clientWithArticles();

    await withMagazinePaths(async () => []);

    expect(find).toHaveBeenCalledWith(
      expect.objectContaining({
        collection: "articles",
        where: publicArticleWhere(),
      }),
    );
  });
});

describe("retired section sitemap exclusion", () => {
  it("drops the section root and every subpath, in every locale", () => {
    const kept = [
      "https://www.aitcommunity.org/en",
      "https://www.aitcommunity.org/nl",
      "https://www.aitcommunity.org/en/agents",
      "https://www.aitcommunity.org/en/communities",
      "https://www.aitcommunity.org/en/events/impact-night",
      "https://www.aitcommunity.org/nl/blog/benchmarks",
      "https://www.aitcommunity.org/en/communities/ait/forum/challenges",
    ];
    const dropped = [
      "https://www.aitcommunity.org/en/benchmark",
      "https://www.aitcommunity.org/nl/benchmark",
      "https://www.aitcommunity.org/en/benchmark/brands/acme",
      "https://www.aitcommunity.org/nl/challenges",
      "https://www.aitcommunity.org/en/challenges/rag-hack",
      "https://www.aitcommunity.org/nl/impact",
      "https://www.aitcommunity.org/en/impact/report",
    ];

    for (const url of dropped) {
      expect(isRetiredSectionSitemapUrl(url)).toBe(true);
    }
    for (const url of kept) {
      expect(isRetiredSectionSitemapUrl(url)).toBe(false);
    }

    expect(
      withoutRetiredSectionUrls(
        [...dropped, ...kept].map((url) => ({ url })),
      ).map((entry) => entry.url),
    ).toEqual(kept);
  });
});

describe("communities that have not started", () => {
  it("lists none of their threads and events", async () => {
    const { unstartedCommunityIds } =
      await import("@/server/communities/community-discovery");
    vi.mocked(unstartedCommunityIds).mockResolvedValueOnce(["waiting-id"]);
    const docs = (kind: string) => [
      { slug: `${kind}-advert`, communityId: "waiting-id" },
      { slug: `${kind}-real`, communityId: "started-id" },
    ];
    const find = vi.fn(async ({ collection }: { collection: string }) => ({
      docs:
        collection === "events"
          ? docs("event")
          : collection === "forum-threads"
            ? docs("thread")
            : [],
    }));
    const urls = urlsOf(
      await buildSitemapEntries(
        async () => ({ find }) as never,
        async () =>
          new Map([
            ["waiting-id", "waiting"],
            ["started-id", "started"],
          ]),
        async () => [],
        async () => [],
        undefined,
        async () => new Map(),
        async () => [],
        undefined,
        async () => [],
        async () => ["started"],
      ),
    ).join("\n");
    expect(urls).toContain("/events/event-real");
    expect(urls).toContain("/communities/started/forum/thread-real");
    expect(urls).not.toContain("advert");
  });
});
