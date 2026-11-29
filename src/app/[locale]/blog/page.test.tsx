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
  expect(within(withCover).getByText("by Dana")).toBeVisible();
  expect(within(withCover).getByAltText("")).toHaveAttribute(
    "src",
    article.mediaUrl,
  );
  const withoutCover = screen.getByRole("link", { name: /Reading notes/ });
  expect(within(withoutCover).queryByAltText("")).not.toBeInTheDocument();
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
