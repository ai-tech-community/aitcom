import { render, screen, within } from "@testing-library/react";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";

import en from "../../../../messages/en.json";
import { SiteShellContext } from "@/components/shells/site-shell-context";
import { publicArticleWhere } from "@/server/articles/public-articles";
import BlogPage from "./page";

const { find } = vi.hoisted(() => ({ find: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => true,
}));
vi.mock("@/server/payload", () => ({
  getPayloadClient: async () => ({ find }),
}));
vi.mock("next-intl/server", () => ({
  getLocale: async () => "en",
  getTranslations: async (
    namespace: "blog" | "redesign.hubExtras.blog" | "redesign.hubExtras.list",
  ) => createTranslator({ locale: "en", messages: en, namespace }),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children }: React.ComponentProps<"a">) => (
    <a href={href}>{children}</a>
  ),
  usePathname: () => "/blog",
  useRouter: () => ({ replace: vi.fn() }),
}));

it("shows blog covers and bylines from the existing listing read", async () => {
  const article = {
    id: 1,
    slug: "field-notes",
    title: "Field notes",
    type: "article",
    authorType: "member",
    authorId: "dana",
    authorName: "Dana",
    content: {
      root: {
        children: [
          { type: "paragraph", children: [{ text: "Opening paragraph." }] },
        ],
      },
    },
    mediaUrl: "/covers/field-notes.jpg",
  };
  find.mockResolvedValue({
    docs: [
      article,
      {
        ...article,
        id: 2,
        slug: "reading-notes",
        title: "Reading notes",
        mediaUrl: null,
      },
    ],
    totalDocs: 2,
    totalPages: 1,
  });

  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <SiteShellContext.Provider value={{ shell: "hub", community: false }}>
        {await BlogPage({ searchParams: Promise.resolve({}) })}
      </SiteShellContext.Provider>
    </NextIntlClientProvider>,
  );

  const withCover = screen.getByRole("link", { name: /Field notes/ });
  expect(withCover).toHaveAttribute("href", "/blog/field-notes");
  const post = withCover.closest("article")!;
  expect(within(post).getByText("Dana")).toBeVisible();
  expect(within(post).getByText("Opening paragraph.")).toBeVisible();
  const cover = within(post).getByAltText("");
  expect(cover).toHaveAttribute(
    "src",
    expect.stringContaining(
      "/_next/image?url=" + encodeURIComponent(article.mediaUrl),
    ),
  );
  expect(cover).toHaveAttribute("sizes", "(min-width: 640px) 112px, 96px");
  const withoutCover = screen.getByRole("link", { name: /Reading notes/ });
  expect(
    within(withoutCover.closest("article")!).queryByAltText(""),
  ).not.toBeInTheDocument();
  expect(find).toHaveBeenCalledExactlyOnceWith({
    collection: "articles",
    where: { and: [publicArticleWhere()] },
    sort: "-publishedAt",
    locale: "en",
    draft: false,
    limit: 10,
    page: 1,
  });
});

it("keeps the tag in the native search submission", async () => {
  find.mockResolvedValue({ docs: [], totalDocs: 0, totalPages: 1 });
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <SiteShellContext.Provider value={{ shell: "hub", community: false }}>
        {await BlogPage({ searchParams: Promise.resolve({ tag: "research" }) })}
      </SiteShellContext.Provider>
    </NextIntlClientProvider>,
  );
  const form = screen.getByRole("searchbox").closest("form")!;
  expect(form.method).toBe("get");
  expect(new FormData(form).get("tag")).toBe("research");
});

it("keeps a saved cover from a host outside the optimizer allowlist", async () => {
  const coverUrl = "https://publisher.example/story-cover.jpg";
  find.mockResolvedValue({
    docs: [
      {
        id: 1,
        slug: "offsite",
        title: "Off-site cover",
        type: "article",
        mediaUrl: coverUrl,
      },
    ],
    totalDocs: 1,
    totalPages: 1,
  });
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <SiteShellContext.Provider value={{ shell: "hub", community: false }}>
        {await BlogPage({ searchParams: Promise.resolve({}) })}
      </SiteShellContext.Provider>
    </NextIntlClientProvider>,
  );
  expect(within(screen.getByRole("article")).getByAltText("")).toHaveAttribute(
    "src",
    coverUrl,
  );
});
