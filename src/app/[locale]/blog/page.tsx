import { BlogCoverImage } from "@/components/blog/blog-cover-image";
import {
  HubResultCount,
  hubListMeta,
} from "@/components/hub-extras/hub-result-count";
import { BlogByline } from "@/components/blog/blog-byline";
import { blogPreview } from "@/lib/blog-content";
import { BookOpen } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { HubSearchField } from "@/components/hub-extras/hub-search-field";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Button } from "@/components/ui/button";
import {
  HubExtrasFrame,
  HubExtrasHeading,
} from "@/components/hub-extras/hub-extras-frame";
import type { AppLocale } from "@/i18n/messages";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { getPayloadClient } from "@/server/payload";
import { publicArticleWhere } from "@/server/articles/public-articles";
import type { Where } from "payload";
import { Link } from "@/i18n/navigation";
import { localeAlternates, buildOgMeta } from "@/lib/metadata";
import { estimateReadingTime } from "@/lib/lexical";
import { buildBlogUrl } from "@/lib/blog-utils";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Blog",
    description:
      "Articles, tutorials, and talk recordings from the AI Tech Community.",
    ...buildOgMeta(
      "Blog",
      "Articles, tutorials, and talk recordings from the AI Tech Community.",
      "Blog",
    ),
    alternates: await localeAlternates("/blog"),
  };
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")}`;
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const locale = await getLocale();
  const t = await getTranslations("blog");
  const params = await searchParams;

  // Parse and clamp page number
  const rawPage =
    typeof params.page === "string" ? parseInt(params.page, 10) : 1;
  const requestedPage = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;

  const q = typeof params.q === "string" ? params.q.trim() : "";
  const tag = typeof params.tag === "string" ? params.tag.trim() : "";

  // Build where conditions
  const conditions: Where[] = [publicArticleWhere()];

  // Search: title or tags match query
  if (q) {
    conditions.push({
      or: [{ title: { like: q } }, { "tags.tag": { like: q } }],
    });
  }

  // Tag filter
  if (tag) {
    conditions.push({ "tags.tag": { like: tag } });
  }

  const payload = await getPayloadClient();
  const result = await payload.find({
    collection: "articles",
    where: { and: conditions },
    sort: "-publishedAt",
    locale: locale as AppLocale,
    draft: false,
    limit: 10,
    page: requestedPage,
  });

  const totalPages = result.totalPages;

  // Redirect to last page if requested page exceeds total (show last page, not empty results)
  if (requestedPage > totalPages && totalPages > 0) {
    redirect(
      buildBlogUrl({
        q: q || undefined,
        tag: tag || undefined,
        page: totalPages,
      }),
    );
  }

  const page = Math.min(requestedPage, Math.max(1, totalPages));
  const articles = result.docs;
  const hasFilters = !!(q || tag);

  const redesigned = isOpenCommunitiesEnabled();
  const copy = await getTranslations("redesign.hubExtras.blog");
  const listCopy = await getTranslations("redesign.hubExtras.list");

  // Type label map using i18n keys for proper localization
  const typeLabels: Record<string, string> = {
    article: t("article"),
    tutorial: t("tutorial"),
    talk_recording: redesigned ? copy("talkRecording") : t("talkRecording"),
  };

  return (
    <HubExtrasFrame
      width="standard"
      className="mx-auto max-w-6xl px-6 py-16 sm:px-12"
    >
      <div className={redesigned ? "mx-auto max-w-3xl" : undefined}>
        <HubExtrasHeading
          title={t("title")}
          description={t("subtitle")}
          actions={
            <>
              <Button asChild variant="outline">
                <a href="/feed.xml">{t("rssFeed")}</a>
              </Button>
              {hasFilters || articles.length > 0 ? (
                <Button asChild>
                  <Link href="/blog/write">{copy("writeTitle")}</Link>
                </Button>
              ) : null}
            </>
          }
          legacy={
            <div className="border-border flex items-center justify-between border-b pb-4">
              <div>
                <h1 className="text-muted-foreground font-mono text-xs font-medium tracking-wider">
                  / {t("title").toUpperCase()}
                </h1>
                <p className="text-muted-foreground mt-1 text-sm">
                  {t("subtitle")}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <a
                  href="/feed.xml"
                  className="border-border text-muted-foreground hover:text-foreground rounded border px-3 py-1 font-mono text-xs tracking-wider transition-colors"
                  title="RSS Feed"
                >
                  {t("rssFeed")}
                </a>
                <Link
                  href="/blog/write"
                  className="border-border text-muted-foreground hover:text-foreground rounded border px-3 py-1 font-mono text-xs tracking-wider transition-colors"
                >
                  + WRITE
                </Link>
              </div>
            </div>
          }
        />

        {/* Search + Filter Bar */}
        <div className="mt-4 space-y-2">
          {redesigned ? (
            <div data-hub-list-row="" className="flex items-center gap-3">
              <HubSearchField
                query={q}
                label={copy("search")}
                params={tag ? { tag } : undefined}
              />
              {q ? (
                <Link
                  data-hub-touch=""
                  href={buildBlogUrl({ tag: tag || undefined })}
                  className="text-muted-foreground text-sm underline-offset-4 hover:underline"
                >
                  {copy("clearSearch")}
                </Link>
              ) : null}
            </div>
          ) : (
            <form method="get" className="flex items-center gap-2">
              {tag && <input type="hidden" name="tag" value={tag} />}
              <input
                name="q"
                type="text"
                defaultValue={q}
                maxLength={200}
                placeholder={`/ ${t("search.placeholder")}`}
                className="border-border text-foreground placeholder:text-muted-foreground w-full rounded border bg-transparent px-3 py-1.5 font-mono text-sm tracking-wider outline-none focus:ring-1 focus:ring-current"
              />
              {q && (
                <Link
                  href={buildBlogUrl({ tag: tag || undefined })}
                  className="text-muted-foreground hover:text-foreground font-mono text-xs tracking-wider transition-colors"
                >
                  {t("search.clear")}
                </Link>
              )}
            </form>
          )}

          {tag && (
            <div className="flex items-center gap-2">
              <span
                data-hub-prose={redesigned ? "" : undefined}
                className="text-muted-foreground font-mono text-xs tracking-wider"
              >
                {redesigned ? copy("filterTag") : t("filter.activeTag")}
              </span>
              <span
                data-hub-prose={redesigned ? "" : undefined}
                className="bg-foreground/10 border-border text-muted-foreground rounded border border-dashed px-1.5 py-0.5 font-mono text-xs tracking-wider"
              >
                {tag}
              </span>
              <Link
                href={buildBlogUrl({ q: q || undefined })}
                aria-label={redesigned ? copy("clearTag") : undefined}
                data-hub-touch={redesigned ? "" : undefined}
                className="text-muted-foreground hover:text-foreground font-mono text-xs transition-colors"
              >
                ×
              </Link>
            </div>
          )}
        </div>
        {redesigned ? (
          <div className="mt-3">
            <HubResultCount count={result.totalDocs} />
          </div>
        ) : null}

        {articles.length === 0 ? (
          redesigned ? (
            <EmptyState
              className="mt-6"
              icon={<BookOpen />}
              title={hasFilters ? t("search.noResults") : t("noArticles")}
              description={
                hasFilters ? copy("searchHelp") : copy("writePurpose")
              }
              action={
                <Button asChild variant={hasFilters ? "outline" : "default"}>
                  <Link href={hasFilters ? "/blog" : "/blog/write"}>
                    {hasFilters ? copy("clearSearch") : copy("writeTitle")}
                  </Link>
                </Button>
              }
            />
          ) : (
            <p className="text-muted-foreground mt-12 text-center">
              {hasFilters ? t("search.noResults") : t("noArticles")}
            </p>
          )
        ) : (
          <>
            {redesigned ? (
              <ul className="mt-4 grid gap-4">
                {articles.map((article) => {
                  const preview = blogPreview(article.content);
                  return (
                    <li key={article.id}>
                      <article className="border-border group bg-card relative rounded-xl border p-5 sm:p-6">
                        <BlogByline
                          author={
                            article.authorType === "member"
                              ? (article.authorName ?? null)
                              : null
                          }
                          date={article.publishedAt}
                          locale={locale}
                        />
                        <div className="mt-4 flex items-start gap-4">
                          <div className="min-w-0 flex-1">
                            <h2
                              dir="auto"
                              className="text-xl leading-snug font-semibold tracking-tight wrap-anywhere"
                            >
                              <Link
                                href={`/blog/${article.slug}`}
                                className="focus-visible:after:ring-ring underline-offset-4 group-hover:underline after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2"
                              >
                                {article.title}
                              </Link>
                            </h2>
                            {preview && (
                              <p
                                dir="auto"
                                className="text-muted-foreground mt-2 line-clamp-2 text-sm leading-relaxed wrap-anywhere"
                              >
                                {preview}
                              </p>
                            )}
                          </div>
                          {article.mediaUrl && (
                            <div className="bg-muted relative aspect-video w-24 shrink-0 overflow-hidden rounded-md sm:w-28">
                              <BlogCoverImage
                                src={article.mediaUrl}
                                alt=""
                                fill
                                sizes="(min-width: 640px) 112px, 96px"
                                className="object-cover"
                              />
                            </div>
                          )}
                        </div>
                        <div className="text-muted-foreground mt-4 flex flex-wrap items-center gap-2 text-xs">
                          <span className="bg-muted rounded-full px-2.5 py-1 font-medium">
                            {typeLabels[article.type] ?? article.type}
                          </span>
                          <span>
                            {t("readingTime", {
                              minutes: estimateReadingTime(article.content),
                            })}
                          </span>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <>
                {/* Table Header - desktop only */}
                <div className="border-border hidden items-center border-b px-4 py-2.5 sm:flex">
                  <span className="text-muted-foreground w-32 font-mono text-xs font-medium tracking-wider">
                    / DATE
                  </span>
                  <span className="text-muted-foreground flex-1 font-mono text-xs font-medium tracking-wider">
                    / TITLE
                  </span>
                  <span className="text-muted-foreground w-20 font-mono text-xs font-medium tracking-wider">
                    / READ
                  </span>
                  <span className="text-muted-foreground font-mono text-xs font-medium tracking-wider">
                    / TYPE
                  </span>
                </div>

                {/* Article Rows */}
                {articles.map((article) => (
                  <Link
                    key={article.id}
                    href={`/blog/${article.slug}`}
                    className="border-border hover:bg-secondary/50 flex flex-col gap-2 border-b px-4 py-4 transition-colors sm:flex-row sm:items-center sm:gap-0 sm:py-3.5"
                  >
                    <span className="text-base leading-snug font-medium sm:order-2 sm:flex-1">
                      {article.title}
                      {article.authorType === "member" &&
                        article.authorName && (
                          <span className="text-muted-foreground ml-2 font-mono text-xs font-normal tracking-wider">
                            by {article.authorName}
                          </span>
                        )}
                    </span>

                    {/* Date + type row on mobile, split on desktop */}
                    <div className="flex items-center gap-3 sm:order-1 sm:w-32">
                      <div className="bg-foreground h-2 w-2 rounded-full" />
                      <span className="font-mono text-xs sm:text-sm">
                        {article.publishedAt
                          ? formatDate(article.publishedAt)
                          : "-"}
                      </span>
                      {/* Type badge - inline on mobile */}
                      <span className="border-border text-muted-foreground rounded border px-2 py-0.5 font-mono text-xs font-medium tracking-wider sm:hidden">
                        {typeLabels[article.type] ?? article.type}
                      </span>
                      {/* Reading time - inline on mobile */}
                      <span className="text-muted-foreground font-mono text-xs tracking-wider sm:hidden">
                        {t("readingTime", {
                          minutes: estimateReadingTime(article.content),
                        })}
                      </span>
                    </div>

                    {/* Reading time - desktop */}
                    <span className="text-muted-foreground hidden w-20 font-mono text-xs tracking-wider sm:order-3 sm:inline">
                      {t("readingTime", {
                        minutes: estimateReadingTime(article.content),
                      })}
                    </span>

                    {/* Type badge - desktop only */}
                    <span className="border-border text-muted-foreground hidden rounded border px-2.5 py-0.5 font-mono text-xs font-medium tracking-wider sm:order-4 sm:inline">
                      {typeLabels[article.type] ?? article.type}
                    </span>
                    <span className="text-muted-foreground ml-4 hidden font-mono text-lg font-light sm:order-5 sm:inline">
                      +
                    </span>
                  </Link>
                ))}
              </>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-6 font-mono text-xs tracking-wider">
                {page > 1 ? (
                  <Link
                    href={buildBlogUrl({
                      q: q || undefined,
                      tag: tag || undefined,
                      page: page - 1,
                    })}
                    data-hub-prose={redesigned ? "" : undefined}
                    data-hub-touch={redesigned ? "" : undefined}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    ← {redesigned ? copy("previous") : t("pagination.prev")}
                  </Link>
                ) : (
                  <span
                    data-hub-prose={redesigned ? "" : undefined}
                    className="text-muted-foreground/40"
                  >
                    ← {redesigned ? copy("previous") : t("pagination.prev")}
                  </span>
                )}

                <span
                  className={redesigned ? hubListMeta : "text-muted-foreground"}
                >
                  {redesigned
                    ? listCopy("page", { page, total: totalPages })
                    : `${page} / ${totalPages}`}
                </span>

                {page < totalPages ? (
                  <Link
                    href={buildBlogUrl({
                      q: q || undefined,
                      tag: tag || undefined,
                      page: page + 1,
                    })}
                    data-hub-prose={redesigned ? "" : undefined}
                    data-hub-touch={redesigned ? "" : undefined}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {redesigned ? copy("next") : t("pagination.next")} →
                  </Link>
                ) : (
                  <span
                    data-hub-prose={redesigned ? "" : undefined}
                    className="text-muted-foreground/40"
                  >
                    {redesigned ? copy("next") : t("pagination.next")} →
                  </span>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </HubExtrasFrame>
  );
}
