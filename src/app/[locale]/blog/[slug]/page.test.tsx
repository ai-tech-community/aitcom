import { render, screen, within } from "@testing-library/react";
import { createTranslator } from "next-intl";
import en from "../../../../../messages/en.json";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Where } from "payload";

import { publicArticleWhere } from "@/server/articles/public-articles";

type FakeArticle = {
  id: number;
  slug: string;
  title: string;
  type: string;
  tags: { tag: string }[];
  status: string;
  authorType: string;
  authorName?: string;
  authorId?: string;
  mediaUrl?: string;
  content?: unknown;
  reviewStatus: string | null;
  magazine: number | null;
};

const state = vi.hoisted(() => ({
  articles: [] as FakeArticle[],
  redesigned: false,
  comments: vi.fn((_props: { articleId: number; editorial?: boolean }) => null),
  finds: [] as { collection: string; where: unknown }[],
}));

/**
 * A Payload `find` that understands only what this page asks for: the
 * slug, and the blog's read rule (as the exact `publicArticleWhere()`
 * object, so the test pins that the lookup uses the one rule).
 */
function matches(article: FakeArticle, where: Where | undefined): boolean {
  if (!where) return true;
  if (JSON.stringify(where) === JSON.stringify(publicArticleWhere())) {
    return (
      article.magazine === null &&
      article.status === "published" &&
      (article.authorType !== "member" || article.reviewStatus === "approved")
    );
  }
  if (Array.isArray(where.and)) {
    return where.and.every((clause) => matches(article, clause));
  }
  const excludedId = (where.id as { not_equals?: number } | undefined)
    ?.not_equals;
  if (excludedId !== undefined) return article.id !== excludedId;
  const slug = (where.slug as { equals?: string } | undefined)?.equals;
  if (slug !== undefined) return article.slug === slug;
  const status = (where.status as { equals?: string } | undefined)?.equals;
  if (status !== undefined) return article.status === status;
  throw new Error(`unexpected where ${JSON.stringify(where)}`);
}

vi.mock("server-only", () => ({}));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.redesigned,
}));

vi.mock("@/server/payload", () => ({
  getPayloadClient: async () => ({
    find: async (args: { collection: string; where?: Where }) => {
      state.finds.push({ collection: args.collection, where: args.where });
      if (args.collection !== "articles") return { docs: [], totalDocs: 0 };
      const docs = state.articles.filter((a) => matches(a, args.where));
      return { docs, totalDocs: docs.length };
    },
  }),
}));

vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getTranslations: async (
    namespace: "blog" | "redesign.hubExtras.blog" | "redesign.hubExtras.list",
  ) => createTranslator({ locale: "en", messages: en, namespace }),
}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

vi.mock("@/server/better-auth/server", () => ({
  getSession: async () => null,
}));

vi.mock("@/lib/metadata", () => ({
  localeAlternates: async (path: string) => ({ canonical: path }),
  buildOgMeta: (title: string) => ({ openGraph: { title } }),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: React.ComponentProps<"a">) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/components/blog/article-comments", () => ({
  ArticleComments: state.comments,
}));
vi.mock("@/components/blog/blog-toc", () => ({
  BlogToc: ({
    headings,
    label,
  }: {
    headings: { slug: string; text: string }[];
    label: string;
  }) => (
    <nav aria-label={label}>
      {headings.map(({ slug, text }) => (
        <a key={slug} href={`#${slug}`}>
          {text}
        </a>
      ))}
    </nav>
  ),
}));
vi.mock("@/components/json-ld", () => ({ JsonLd: () => null }));

import ArticleDetailPage, { generateMetadata } from "./page";

function article(overrides: Partial<FakeArticle> = {}): FakeArticle {
  return {
    id: 42,
    slug: "our-funding-plans",
    title: "Our funding plans",
    type: "article",
    tags: [{ tag: "funding" }],
    status: "published",
    authorType: "member",
    reviewStatus: "approved",
    magazine: null,
    ...overrides,
  };
}

const params = () => Promise.resolve({ slug: "our-funding-plans" });

beforeEach(() => {
  state.redesigned = false;
  state.articles = [];
  state.finds = [];
  state.comments.mockClear();
});

describe("blog article page read rule", () => {
  it("a published magazine article has no blog metadata and no blog page", async () => {
    // Published because its (members-only) issue was published.
    state.articles = [article({ magazine: 3 })];

    expect(await generateMetadata({ params: params() })).toEqual({});
    await expect(ArticleDetailPage({ params: params() })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    // Nothing else on the route was read for it (no comments, no related).
    expect(state.finds.every((f) => f.collection === "articles")).toBe(true);
    expect(state.finds).toHaveLength(2);
  });

  it("the lookup itself applies the blog's one read rule", async () => {
    state.articles = [article()];
    await generateMetadata({ params: params() });
    expect(state.finds[0]).toEqual({
      collection: "articles",
      where: {
        and: [{ slug: { equals: "our-funding-plans" } }, publicArticleWhere()],
      },
    });
  });

  it("a member's article still in review has no blog metadata", async () => {
    state.articles = [article({ reviewStatus: "pending_review" })];
    expect(await generateMetadata({ params: params() })).toEqual({});
  });

  it("a public blog article keeps its metadata", async () => {
    state.articles = [article()];
    const meta = await generateMetadata({ params: params() });
    expect(meta.title).toBe("Our funding plans");
    expect(meta.description).toBe("Article - funding");
  });
});

it("fills the redesigned reading rail from the existing article and related results", async () => {
  state.redesigned = true;
  state.articles = [
    article({
      authorName: "Daan V.",
      authorId: "daan",
      mediaUrl: "/photos/field-notes.jpg",
      tags: [],
      content: {
        root: {
          children: [
            {
              type: "heading",
              tag: "h1",
              children: [{ type: "text", text: "Our funding plans" }],
            },
            {
              type: "heading",
              tag: "h2",
              children: [{ type: "text", text: "What changed" }],
            },
          ],
        },
      },
    }),
    article({ id: 43, slug: "related-notes", title: "Related notes" }),
  ];

  render(await ArticleDetailPage({ params: params() }));

  const rail = screen.getByRole("complementary");
  expect(
    screen.getAllByRole("heading", { name: "Our funding plans" }),
  ).toHaveLength(1);
  expect(screen.getByText("Daan V.")).toBeInTheDocument();
  expect(screen.getByText("DV")).toBeInTheDocument();
  expect(within(rail).queryByAltText("")).not.toBeInTheDocument();
  expect(
    screen.getByRole("img", { name: "Our funding plans" }),
  ).toHaveAttribute(
    "src",
    expect.stringContaining("/_next/image?url=%2Fphotos%2Ffield-notes.jpg"),
  );
  const outline = within(rail).getByRole("navigation", {
    name: "In this article",
  });
  expect(
    within(outline).getByRole("link", { name: "What changed" }),
  ).toHaveAttribute("href", "#what-changed");
  expect(document.getElementById("what-changed")).toBeInTheDocument();
  expect(
    within(rail).getByRole("link", { name: /Related notes/ }),
  ).toHaveAttribute("href", "/blog/related-notes");
  expect(screen.getByText("0 comments")).toHaveClass("font-sans");
  expect(state.finds.map(({ collection }) => collection)).toEqual([
    "articles",
    "articles",
    "comments",
  ]);
});

it.each([false, true])(
  "keeps the article comment thread with editorial mode %s",
  async (editorial) => {
    state.redesigned = editorial;
    state.articles = [article()];

    render(await ArticleDetailPage({ params: params() }));

    expect(state.comments.mock.calls[0]?.[0]).toMatchObject({
      articleId: 42,
      initialComments: [],
      editorial,
    });
  },
);
