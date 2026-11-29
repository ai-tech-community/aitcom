import {
  HubResultCount,
  hubListMeta,
} from "@/components/hub-extras/hub-result-count";
import {
  StorylineEmpty,
  StorylineLoadError,
} from "@/components/news/storyline-states";
import { HubSearchField } from "@/components/hub-extras/hub-search-field";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { StoryContributeDialog } from "@/components/news/story-contribute-dialog";
import { NewsSection } from "@/components/news/news-section";
import { Link } from "@/i18n/navigation";
import { StorylineList } from "@/components/news/storyline-reader";
import { getSession } from "@/server/better-auth/server";
import { listStorylines } from "@/server/news/storylines";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("newsStories");
  return {
    title: t("title"),
    description: t("intro"),
    robots: { index: false, follow: true },
  };
}
export default async function StoriesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const t = await getTranslations("newsStories");
  const tabs = await getTranslations("newsPage");
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 200) : "";
  const page =
    typeof params.page === "string" ? Number.parseInt(params.page, 10) : 1;
  let result;
  try {
    const session = await getSession();
    const viewerId = session?.user?.id;
    result = await listStorylines({
      q,
      page,
      ...(viewerId ? { viewerId } : {}),
    });
  } catch (err) {
    console.error("news: could not load story index", err);
  }
  const href = (p: number) =>
    `/news/stories?${new URLSearchParams({ q, page: String(p) })}`;
  const redesigned = isOpenCommunitiesEnabled();
  const copy = await getTranslations("redesign.hubExtras.news");
  return (
    <NewsSection
      title={t("title")}
      description={copy("storiesPurpose")}
      label={tabs("tabsLabel")}
      news={tabs("tabNews")}
      stories={tabs("tabStories")}
      actions={<StoryContributeDialog />}
    >
      {redesigned ? (
        <div data-hub-list-row="" className="mb-4">
          <HubSearchField
            query={q}
            label={t("search")}
            placeholder={t("searchHint")}
          />
        </div>
      ) : (
        <form method="get" className="mb-4 flex items-end gap-3">
          <label className="min-w-0 flex-1 text-sm">
            <span className="sr-only">{t("search")}</span>
            <Input
              name="q"
              defaultValue={q}
              placeholder={t("searchHint")}
              maxLength={200}
            />
          </label>
          <Button type="submit" variant="outline">
            {t("apply")}
          </Button>
        </form>
      )}
      {redesigned && result ? (
        <div className="mb-4">
          <HubResultCount count={result.total} />
        </div>
      ) : null}
      {!result ? (
        <StorylineLoadError />
      ) : result.items.length ? (
        <StorylineList items={result.items} />
      ) : (
        <StorylineEmpty searching={!!q} />
      )}
      {result && result.totalPages > 1 && (
        <nav
          className="mt-6 flex items-center justify-between gap-4"
          aria-label={t("title")}
        >
          {result.page > 1 ? (
            <Link
              href={href(result.page - 1)}
              className="underline underline-offset-4"
            >
              {t("previous")}
            </Link>
          ) : (
            <span />
          )}
          <span
            className={
              redesigned ? hubListMeta : "text-muted-foreground text-sm"
            }
          >
            {t("page", { page: result.page, total: result.totalPages })}
          </span>
          {result.page < result.totalPages ? (
            <Link
              href={href(result.page + 1)}
              className="underline underline-offset-4"
            >
              {t("next")}
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </NewsSection>
  );
}
