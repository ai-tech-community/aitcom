import type { CSSProperties } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { MoreLink } from "@/components/ui/more-link";
import { SectionLabel } from "@/components/ui/section-label";
import { cn } from "@/lib/utils";
import type { HomeNewsItem } from "@/server/news/home";
import { publicNewsSource } from "./public-news-source";

export function LatestNews({
  items,
  embedded = false,
}: {
  items: readonly HomeNewsItem[];
  embedded?: boolean;
}) {
  const t = useTranslations("homeNews");
  if (!items.length) return null;
  return (
    <section
      aria-labelledby="home-news-title"
      className={embedded ? "min-w-0" : "px-6 py-12 sm:px-12"}
    >
      <SectionLabel id="home-news-title" className="pb-4">
        {t("title")}
      </SectionLabel>
      <HomeNewsList items={items} embedded={embedded} />
      <div className="mt-4 flex flex-wrap justify-end gap-x-6 gap-y-2">
        <MoreLink href="/news">{t("allNews")}</MoreLink>
        <MoreLink href="/news/stories">{t("allStories")}</MoreLink>
      </div>
    </section>
  );
}

export function HomeNewsList({
  items,
  embedded = false,
  featured = false,
  sourceMode = "legacy",
}: {
  items: readonly HomeNewsItem[];
  embedded?: boolean;
  featured?: boolean;
  sourceMode?: "legacy" | "public";
}) {
  const t = useTranslations("homeNews");
  const locale = useLocale();
  const date = new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  const split = featured && items.length > 1;
  return (
    <ol
      style={
        split
          ? ({ "--news-rows": items.length - 1 } as CSSProperties)
          : undefined
      }
      className={cn(
        "divide-border border-border divide-y border-b",
        featured && "divide-y-0 border-b-0",
        split &&
          "grid items-start md:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)] md:grid-rows-[repeat(var(--news-rows),auto)] md:gap-x-10 lg:gap-x-16",
      )}
    >
      {items.map((item, index) => {
        const lead = featured && index === 0;
        const source =
          sourceMode === "public" ? publicNewsSource(item) : item.source;
        return (
          <li
            key={`${item.kind}-${item.id}`}
            className={cn(
              "py-5",
              lead && "min-w-0 pt-6 pb-7 md:py-7",
              lead &&
                split &&
                "border-border border-b md:col-start-1 md:row-start-1 md:row-end-[-1] md:self-stretch md:border-e md:border-b-0 md:pe-10 lg:pe-16",
              featured && !lead && "border-border border-b py-4 md:col-start-2",
            )}
          >
            <article
              className={cn(
                embedded
                  ? "grid gap-2"
                  : "grid gap-2 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6",
                featured && "min-w-0",
                lead && "flex max-w-3xl flex-col gap-3",
              )}
            >
              <div
                className={cn(
                  "flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs",
                  lead ? "text-foreground" : "text-muted-foreground",
                  !embedded && "sm:flex-col sm:gap-2",
                )}
              >
                <span className={cn("font-medium", !lead && "text-foreground")}>
                  {t(item.kind)}
                </span>
                <time dateTime={item.date} className="font-mono">
                  {date.format(new Date(item.date))}
                </time>
              </div>
              <div className="min-w-0">
                <h3
                  className={cn(
                    "text-base leading-snug font-semibold",
                    featured && "wrap-anywhere",
                    !embedded && "sm:text-lg",
                    lead &&
                      "font-serif text-4xl leading-[1.08] font-medium tracking-tight text-pretty lg:text-5xl",
                  )}
                  lang={item.englishFallback ? "en" : undefined}
                >
                  {item.kind === "story" ? (
                    <Link
                      href={item.href}
                      className="focus-visible:ring-ring rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                    >
                      {item.title}
                    </Link>
                  ) : (
                    <a
                      href={item.href}
                      rel="noopener noreferrer"
                      className="focus-visible:ring-ring rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                    >
                      {item.title}
                    </a>
                  )}
                </h3>
                {(!embedded || lead) && (
                  <p
                    className={cn(
                      "max-w-prose leading-relaxed",
                      lead
                        ? "text-foreground/80 mt-4 line-clamp-4 text-base"
                        : "text-muted-foreground mt-1 line-clamp-2 text-sm",
                    )}
                    lang={item.englishFallback ? "en" : undefined}
                  >
                    {item.summary}
                  </p>
                )}
                {source ? (
                  <p
                    className={cn(
                      "mt-2 text-xs",
                      !lead && "text-muted-foreground",
                    )}
                  >
                    {source}
                  </p>
                ) : null}
                {item.englishFallback ? (
                  <p
                    className={cn(
                      "mt-2 text-xs",
                      !lead && "text-muted-foreground",
                    )}
                  >
                    {t("englishFallback")}
                  </p>
                ) : null}
              </div>
            </article>
          </li>
        );
      })}
    </ol>
  );
}
