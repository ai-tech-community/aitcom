import { getInitials } from "@/lib/avatar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { hubListMeta } from "@/components/hub-extras/hub-result-count";
import { cn } from "@/lib/utils";
import { HubExtrasFrame } from "@/components/hub-extras/hub-extras-frame";
import type { AppLocale } from "@/i18n/messages";
import { cache } from "react";
import type { Metadata } from "next";
import Image from "next/image";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { getLocale, getTranslations } from "next-intl/server";
import { getPayloadClient } from "@/server/payload";
import {
  isPublicArticle,
  publicArticleWhere,
} from "@/server/articles/public-articles";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import type { Where } from "payload";
import {
  LexicalRenderer,
  extractHeadings,
  estimateReadingTime,
} from "@/lib/lexical";
import { localeAlternates, buildOgMeta } from "@/lib/metadata";
import { JsonLd } from "@/components/json-ld";
import { getSession } from "@/server/better-auth/server";
import { ArticleComments } from "@/components/blog/article-comments";
import { BlogToc } from "@/components/blog/blog-toc";

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${String(d.getDate()).padStart(2, "0")}`;
}

/**
 * The blog article at `slug`, only when the blog's one read rule
 * (`publicArticleWhere`) lets the public read it. Metadata, the page and
 * every other read on this route use this lookup, so none of them can see
 * an article the blog does not show (a magazine article, a member's
 * article still in review).
 */
const getArticleBySlug = cache(async (slug: string, locale: string) => {
  const payload = await getPayloadClient();
  const { docs } = await payload.find({
    collection: "articles",
    where: {
      and: [{ slug: { equals: slug } }, publicArticleWhere()],
    },
    locale: locale as AppLocale,
    limit: 1,
    draft: false,
  });
  return docs[0] ?? null;
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const article = await getArticleBySlug(slug, locale);
  if (!article) return {};

  const tags = Array.isArray(article.tags)
    ? (article.tags as { tag: string }[]).map((t) => t.tag)
    : [];
  const description =
    tags.length > 0
      ? `${article.type.charAt(0).toUpperCase() + article.type.slice(1)} - ${tags.join(", ")}`
      : `${article.type.charAt(0).toUpperCase() + article.type.slice(1)} from AIT Community`;

  return {
    title: article.title,
    description,
    ...buildOgMeta(article.title, description, tags.join(" · ") || "Blog"),
    alternates: await localeAlternates(`/blog/${slug}`),
  };
}

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getLocale();
  const [t, copy, listCopy] = await Promise.all([
    getTranslations("blog"),
    getTranslations("redesign.hubExtras.blog"),
    getTranslations("redesign.hubExtras.list"),
  ]);
  const redesigned = isOpenCommunitiesEnabled();

  const article = await getArticleBySlug(slug, locale);
  if (!article) return notFound();
  // The lookup already applies the rule; this guards a future edit of it.
  if (!isPublicArticle(article)) return notFound();

  const typeLabels: Record<string, string> = {
    article: t("article"),
    tutorial: t("tutorial"),
    talk_recording: redesigned ? copy("talkRecording") : t("talkRecording"),
  };

  const tags = Array.isArray(article.tags)
    ? (article.tags as { id?: string; tag: string }[]).map((t) => t.tag)
    : [];

  const headings = extractHeadings(article.content);
  const showToc = headings.length >= 2;

  // Fetch related articles
  const payload = await getPayloadClient();
  const publishedFilter: Where[] = [publicArticleWhere()];

  let relatedArticles: (typeof article)[] = [];

  if (tags.length > 0) {
    // Query articles sharing at least one tag
    const { docs: tagMatched } = await payload.find({
      collection: "articles",
      where: {
        and: [
          ...publishedFilter,
          { id: { not_equals: article.id } },
          {
            or: tags.map((tagName) => ({ "tags.tag": { equals: tagName } })),
          },
        ],
      },
      sort: "-publishedAt",
      locale: locale as AppLocale,
      draft: false,
      limit: 10,
    });

    // Sort by number of shared tags (descending), then by publishedAt
    const tagSet = new Set(tags);
    relatedArticles = tagMatched
      .map((a) => {
        const aTags = Array.isArray(a.tags)
          ? (a.tags as { tag: string }[]).map((tagObj) => tagObj.tag)
          : [];
        const sharedCount = aTags.filter((tagStr) => tagSet.has(tagStr)).length;
        return { article: a, sharedCount };
      })
      .sort((a, b) => {
        if (b.sharedCount !== a.sharedCount)
          return b.sharedCount - a.sharedCount;
        const aDate = a.article.publishedAt ?? "";
        const bDate = b.article.publishedAt ?? "";
        return bDate.localeCompare(aDate);
      })
      .slice(0, 3)
      .map((r) => r.article);
  }

  // Pad with recent articles if fewer than 3
  if (relatedArticles.length < 3) {
    const excludeIds = [article.id, ...relatedArticles.map((a) => a.id)];
    const { docs: recent } = await payload.find({
      collection: "articles",
      where: {
        and: [
          ...publishedFilter,
          ...excludeIds.map((id) => ({ id: { not_equals: id } })),
        ],
      },
      sort: "-publishedAt",
      locale: locale as AppLocale,
      draft: false,
      limit: 3 - relatedArticles.length,
    });
    relatedArticles = [...relatedArticles, ...recent];
  }

  // Fetch comments
  const { docs: comments, totalDocs: commentCount } = await payload.find({
    collection: "comments",
    where: { articleId: { equals: article.id } },
    sort: "createdAt",
    limit: 100,
    depth: 0,
  });

  // Get session for current user
  const session = await getSession();

  const author = article.authorType === "member" ? article.authorName : null;
  const hasOutline = redesigned ? headings.length > 0 : showToc;
  const hasRail = Boolean(author) || hasOutline || relatedArticles.length > 0;
  const related = relatedArticles.length > 0 && (
    <div className={redesigned ? "border-border border-t pt-4" : "mt-8"}>
      <h2 className="text-muted-foreground mb-3 font-mono text-xs font-medium tracking-wider">
        / {t("related.title")}
      </h2>
      <div
        className={
          redesigned ? "grid gap-1" : "grid grid-cols-1 gap-4 sm:grid-cols-3"
        }
      >
        {relatedArticles.map((related) => (
          <Link
            key={related.id}
            href={`/blog/${related.slug}`}
            className={
              redesigned
                ? "focus-visible:ring-ring group grid min-h-11 content-center rounded-sm py-2 focus-visible:ring-2 focus-visible:outline-none"
                : "border-border hover:bg-secondary/50 rounded border p-4 transition-colors"
            }
          >
            <span
              className={cn(
                "text-sm leading-snug font-medium",
                redesigned && "underline-offset-4 group-hover:underline",
              )}
            >
              {related.title}
            </span>
            <div
              className={cn(
                "text-muted-foreground mt-2 flex items-center gap-2 text-xs",
                redesigned ? "flex-wrap" : "font-mono tracking-wider",
              )}
            >
              <span
                data-hub-prose=""
                className="border-border rounded border px-1.5 py-0.5 font-medium"
              >
                {typeLabels[related.type] ?? related.type}
              </span>
              {related.publishedAt && (
                <span className={redesigned ? "font-mono" : undefined}>
                  {formatDate(related.publishedAt)}
                </span>
              )}
              <span>
                {t("readingTime", {
                  minutes: estimateReadingTime(related.content),
                })}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );

  return (
    <HubExtrasFrame
      width="reading"
      className="mx-auto max-w-6xl px-6 py-16 sm:px-12"
    >
      <JsonLd
        data={{
          "@type": "Article",
          headline: article.title,
          ...(article.publishedAt
            ? { datePublished: article.publishedAt }
            : {}),
          ...(article.mediaUrl ? { image: article.mediaUrl } : {}),
          author:
            article.authorType === "member" && article.authorName
              ? { "@type": "Person" as const, name: article.authorName }
              : {
                  "@type": "Organization" as const,
                  name: "AIT Community",
                  url: "https://aitcommunity.org",
                },
          publisher: {
            "@type": "Organization",
            name: "AIT Community",
            logo: {
              "@type": "ImageObject",
              url: "https://aitcommunity.org/logo.png",
            },
          },
        }}
      />

      <div
        className={
          redesigned
            ? cn(
                "mx-auto grid max-w-[70ch] gap-8",
                hasRail &&
                  "lg:max-w-[70rem] lg:grid-cols-[minmax(0,70ch)_minmax(14rem,19rem)] lg:justify-center lg:gap-12",
              )
            : "contents"
        }
      >
        <div className={redesigned ? "min-w-0" : "contents"}>
          {!redesigned && (
            <Link
              href="/blog"
              data-hub-prose=""
              data-hub-touch=""
              className="text-muted-foreground hover:text-foreground font-mono text-xs tracking-wider transition-colors"
            >
              {t("backToBlog")}
            </Link>
          )}

          {/* Meta line */}
          <div
            className={cn(
              "text-muted-foreground flex flex-wrap items-center gap-3",
              redesigned ? "text-sm" : "mt-6 font-mono text-xs tracking-wider",
            )}
          >
            {article.publishedAt && (
              <>
                <span className={redesigned ? "font-mono text-xs" : undefined}>
                  {formatDate(article.publishedAt)}
                </span>
                {!redesigned ? <span className="text-border">|</span> : null}
              </>
            )}
            <span
              data-hub-prose=""
              className="border-border rounded border px-2.5 py-0.5 font-medium"
            >
              {typeLabels[article.type] ?? article.type}
            </span>
            {article.authorType === "member" && article.authorName && (
              <>
                {!redesigned ? <span className="text-border">|</span> : null}
                <span
                  data-hub-prose=""
                  className={redesigned ? "lg:hidden" : undefined}
                >
                  {redesigned
                    ? copy("byAuthor", { name: article.authorName })
                    : `by ${article.authorName}`}
                </span>
              </>
            )}
            {!redesigned ? <span className="text-border">|</span> : null}
            <span className={redesigned ? hubListMeta : undefined}>
              {redesigned
                ? copy("comments", { count: commentCount })
                : t("comments.count", { count: commentCount })}
            </span>
          </div>

          {/* Title */}
          <h1
            data-hub-page-title=""
            className="mt-4 text-4xl font-semibold tracking-tight"
          >
            {article.title}
          </h1>

          {/* Tags */}
          {tags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <Link
                  key={tag}
                  data-hub-prose=""
                  data-hub-touch=""
                  href={`/blog?tag=${encodeURIComponent(tag)}`}
                  className="border-border text-muted-foreground hover:text-foreground cursor-pointer rounded border border-dashed px-1.5 py-0.5 font-mono text-xs tracking-wider transition-colors"
                >
                  {tag}
                </Link>
              ))}
            </div>
          )}

          {/* Featured Image */}
          {article.mediaUrl && (
            <div
              data-hub-reading-measure=""
              className="mt-6 overflow-hidden rounded"
            >
              <Image
                src={article.mediaUrl}
                unoptimized={redesigned}
                alt={article.title}
                width={800}
                height={450}
                className="w-full object-cover"
                priority
              />
            </div>
          )}

          {redesigned && hasOutline ? (
            <div className="mt-5 lg:hidden">
              <BlogToc
                headings={headings}
                label={listCopy("outline")}
                redesigned
              />
            </div>
          ) : null}

          {/* Content area */}
          <div
            className={`border-border mt-8 border-t pt-8 ${!redesigned && showToc ? "flex gap-8" : ""}`}
          >
            {/* Article content */}
            <div
              data-hub-reading-measure=""
              className={!redesigned && showToc ? "min-w-0 flex-1" : ""}
            >
              <LexicalRenderer content={article.content} />
            </div>

            {/* Table of Contents sidebar */}
            {!redesigned && showToc && (
              <BlogToc headings={headings} label={t("tableOfContents")} />
            )}
          </div>

          {/* Share */}
          <div className="mt-8">
            <h2 className="text-muted-foreground mb-3 font-mono text-xs font-medium tracking-wider">
              / {t("share.title")}
            </h2>
            <div className="flex items-center gap-2">
              <a
                href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(`https://aitcommunity.org/en/blog/${slug}`)}&text=${encodeURIComponent(article.title)}`}
                target="_blank"
                rel="noopener noreferrer"
                data-hub-prose=""
                data-hub-touch=""
                className="border-border text-muted-foreground hover:text-foreground rounded border px-3 py-1 font-mono text-xs tracking-wider transition-colors"
              >
                {redesigned ? copy("shareTwitter") : t("share.twitter")}
              </a>
              <a
                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(`https://aitcommunity.org/en/blog/${slug}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                data-hub-prose=""
                data-hub-touch=""
                className="border-border text-muted-foreground hover:text-foreground rounded border px-3 py-1 font-mono text-xs tracking-wider transition-colors"
              >
                {redesigned ? copy("shareLinkedIn") : t("share.linkedin")}
              </a>
              <a
                href={`https://aitcommunity.org/en/blog/${slug}`}
                title={
                  redesigned ? copy("copyLinkHint") : "Right-click to copy link"
                }
                data-hub-prose=""
                data-hub-touch=""
                className="border-border text-muted-foreground hover:text-foreground rounded border px-3 py-1 font-mono text-xs tracking-wider transition-colors"
              >
                {redesigned ? copy("shareLink") : t("share.copyLink")}
              </a>
            </div>
          </div>

          {!redesigned ? related : null}

          {/* Comments */}
          <ArticleComments
            editorial={redesigned}
            articleId={article.id}
            initialComments={comments.map((doc) => ({
              id: doc.id,
              content: doc.content,
              parentId: doc.parentId ?? null,
              createdAt: doc.createdAt,
              authorId: doc.authorId,
              authorName: doc.authorName ?? null,
            }))}
            currentUserId={session?.user?.id}
          />
        </div>
        {redesigned && hasRail ? (
          <aside className="min-w-0 space-y-6 lg:pt-1">
            {author ? (
              <div className="border-border bg-muted/30 flex min-w-0 items-center gap-3 rounded-lg border p-4">
                <Avatar aria-hidden className="size-10">
                  <AvatarFallback className="bg-background text-foreground">
                    {getInitials(author)}
                  </AvatarFallback>
                </Avatar>
                <div className="min-w-0">
                  <p className="text-muted-foreground text-xs">
                    {listCopy("author")}
                  </p>
                  <p className="text-sm font-medium wrap-break-word">
                    {author}
                  </p>
                </div>
              </div>
            ) : null}
            {hasOutline ? (
              <div className="hidden lg:block">
                <BlogToc
                  headings={headings}
                  label={listCopy("outline")}
                  redesigned
                />
              </div>
            ) : null}
            {related}
          </aside>
        ) : null}
      </div>
    </HubExtrasFrame>
  );
}
