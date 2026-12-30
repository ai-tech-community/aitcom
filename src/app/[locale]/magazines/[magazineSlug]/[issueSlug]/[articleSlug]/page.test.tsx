// The article page answers 404 when the read model does, loads comments
// only for an article readers can reach, and is indexed only when its
// issue reaches outsiders (Decision 9).
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import en from "../../../../../../../messages/en.json";
import {
  articlePage,
  magazineArticle,
  previewArticlePage,
} from "@/components/magazines/test-fixtures";
import type { MagazineArticlePageData } from "@/server/magazines/reading";

const state = vi.hoisted(() => ({
  communityRobots: vi.fn(async (): Promise<object> => ({})),
  data: null as MagazineArticlePageData | null,
  gate: null as { community: { slug: string } } | null,
  viewerId: "viewer-1" as string | null,
  calls: [] as unknown[],
  commentReads: [] as unknown[],
}));

vi.mock("server-only", () => ({}));
vi.mock("@/components/magazines/reading/magazine-font-scope", () => ({
  MagazineFontScope: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (opts: { namespace?: string }) =>
    createTranslator({
      locale: "en",
      messages: en,
      namespace: opts.namespace as never,
    }),
  getLocale: async () => "en",
}));
vi.mock("@/server/better-auth/server", () => ({
  getSession: async () =>
    state.viewerId ? { user: { id: state.viewerId } } : null,
}));
vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/communities/community-discovery", () => ({
  communitySearchRobots: state.communityRobots,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/server/payload", () => ({ getPayloadClient: async () => ({}) }));
vi.mock("@/server/magazines/reading", () => ({
  loadIssueMembershipGate: async () => state.gate,
  loadMagazineArticlePage: async (_deps: unknown, opts: unknown) => {
    state.calls.push(opts);
    return state.data;
  },
}));
vi.mock("@/server/articles/article-comments", () => ({
  listArticleComments: async (_payload: unknown, articleId: number) => {
    state.commentReads.push(articleId);
    return [{ id: 1, content: "Hi", parentId: null }];
  },
}));
vi.mock("@/components/magazines/reading/magazine-article", () => ({
  MagazineArticle: () => null,
}));

import MagazineArticlePage, { dynamic, generateMetadata } from "./page";

const params = Promise.resolve({
  locale: "en",
  magazineSlug: "agents-weekly",
  issueSlug: "issue-4",
  articleSlug: "agents-that-know-when-to-stop",
});

/** The props the page hands the long-read, inside the type-pair wrapper. */
async function renderedProps() {
  const element = (await MagazineArticlePage({ params })) as {
    props: { children: { props: { comments: unknown[]; url: string } } };
  };
  return element.props.children.props;
}

beforeEach(() => {
  state.data = null;
  state.gate = null;
  state.viewerId = "viewer-1";
  state.calls = [];
  state.commentReads = [];
});

describe("magazine article page", () => {
  it("hands the server's absolute canonical URL to sharing", async () => {
    state.data = articlePage();
    const props = await renderedProps();
    const metadata = await generateMetadata({ params });
    expect(props.url).toBe(metadata.alternates?.canonical);
    expect(props.url).toMatch(
      /^https:\/\/.*\/en\/magazines\/agents-weekly\/issue-4\/agents-that-know-when-to-stop$/,
    );
  });

  it("never fetches comments for a preview article", async () => {
    state.data = previewArticlePage();
    expect((await renderedProps()).comments).toEqual([]);
    expect(state.commentReads).toEqual([]);
  });

  it("is rendered per request", () => {
    expect(dynamic).toBe("force-dynamic");
  });

  it("is a 404 with empty metadata when the read model answers null", async () => {
    await expect(MagazineArticlePage({ params })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    expect(await generateMetadata({ params })).toEqual({});
    expect(state.calls[0]).toEqual({
      magazineSlug: "agents-weekly",
      issueSlug: "issue-4",
      articleSlug: "agents-that-know-when-to-stop",
      viewerId: "viewer-1",
      locale: "en",
    });
  });

  it("indexes an article in an effectively public issue", async () => {
    state.data = articlePage();
    const meta = await generateMetadata({ params });
    expect(meta.robots).toBeUndefined();
    expect(meta.title).toBe("Agents that know when to stop · Agents Weekly");
    expect(meta.description).toBe(
      "An article in issue 4 of Agents Weekly, a magazine by Amsterdam AI Builders.",
    );
    expect(meta.alternates?.canonical).toMatch(
      /\/en\/magazines\/agents-weekly\/issue-4\/agents-that-know-when-to-stop$/,
    );
  });

  it("indexes a preview article using the resolver's outsider reach", async () => {
    state.data = previewArticlePage();
    expect((await generateMetadata({ params })).robots).toBeUndefined();
  });

  it("keeps it out of search when the issue is members-only in effect, or an editor's draft", async () => {
    for (const data of [
      articlePage({
        issue: {
          visibility: "public",
          effectiveVisibility: "members",
          outsiderReach: "none",
        },
      }),
      articlePage({
        issue: {
          visibility: "members",
          effectiveVisibility: "members",
          outsiderReach: "none",
        },
      }),
      articlePage({
        access: "editor",
        issue: { status: "draft", outsiderReach: "none" },
      }),
    ]) {
      state.data = data;
      expect((await generateMetadata({ params })).robots).toEqual({
        index: false,
      });
    }
  });

  it("keeps a staff-hidden magazine out of search while the page still opens", async () => {
    state.data = articlePage();
    state.data.magazine.staffHidden = true;
    expect((await generateMetadata({ params })).robots).toEqual({
      index: false,
    });
    await expect(MagazineArticlePage({ params })).resolves.toBeTruthy();
  });

  it("a public or preview article points at its own share image", async () => {
    for (const data of [articlePage(), previewArticlePage()]) {
      state.data = data;
      const meta = await generateMetadata({ params });
      expect(meta.openGraph?.images).toEqual([
        "/en/og/magazine/agents-weekly/issue-4/agents-that-know-when-to-stop",
      ]);
      expect(meta.twitter?.images).toEqual([
        "/en/og/magazine/agents-weekly/issue-4/agents-that-know-when-to-stop",
      ]);
    }
  });

  it("a members-only article keeps its existing image fallback", async () => {
    state.data = articlePage({
      issue: { outsiderReach: "none" },
      article: magazineArticle({ mediaUrl: "https://cdn.example.com/a.jpg" }),
    });
    expect((await generateMetadata({ params })).openGraph?.images).toEqual([
      "https://cdn.example.com/a.jpg",
    ]);
  });

  it("hands the article, its comments and the viewer to the long-read", async () => {
    state.data = articlePage();
    const props = await renderedProps();
    expect(state.commentReads).toEqual([1]);
    expect(props).toEqual({
      data: state.data,
      url: "https://www.aitcommunity.org/en/magazines/agents-weekly/issue-4/agents-that-know-when-to-stop",
      comments: [{ id: 1, content: "Hi", parentId: null }],
      currentUserId: "viewer-1",
    });
  });

  it("does not read comments for an editor's preview of a draft", async () => {
    state.data = articlePage({
      access: "editor",
      article: magazineArticle({ status: "draft" }),
    });
    const props = await renderedProps();
    expect(state.commentReads).toEqual([]);
    expect(props.comments).toEqual([]);
  });
});

describe("members-only reading destination", () => {
  it.each([null, "outsider-1"])(
    "shows the membership gate for viewer %s",
    async (viewerId) => {
      state.viewerId = viewerId;
      state.gate = { community: { slug: "night-owls" } };
      const page = await MagazineArticlePage({ params });
      expect(page.props).toMatchObject({
        communitySlug: "night-owls",
        signedIn: viewerId !== null,
        returnPath:
          "/en/magazines/agents-weekly/issue-4/agents-that-know-when-to-stop",
      });
      const metadata = await generateMetadata({ params });
      expect(metadata.robots).toEqual({ index: false, follow: false });
      expect(metadata.title).toBe("This issue is for community members");
      expect(metadata.openGraph).toBeUndefined();
      expect(state.commentReads).toEqual([]);
    },
  );
});

it("stays out of search while its community has not started", async () => {
  state.data = articlePage();
  state.communityRobots.mockResolvedValueOnce({ robots: { index: false } });
  expect((await generateMetadata({ params })).robots).toEqual({ index: false });
  expect(state.communityRobots).toHaveBeenLastCalledWith(
    {},
    { slug: "amsterdam-ai" },
  );
});
