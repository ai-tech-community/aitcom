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
          "grid gap-x-5 gap-y-2 sm:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] sm:grid-rows-[repeat(var(--news-rows),1fr)] sm:gap-y-0",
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
              lead &&
                "bg-card border-border flex rounded-xl border px-5 sm:px-6 sm:py-6",
              lead && split && "sm:col-start-1 sm:row-start-1 sm:row-end-[-1]",
              featured &&
                !lead &&
                "border-border flex items-center border-b py-2 sm:col-start-2",
            )}
          >
            <article
              className={cn(
                embedded
                  ? "grid gap-2"
                  : "grid gap-2 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-6",
                featured && "min-w-0",
                lead && "flex flex-1 flex-col gap-4 sm:gap-5",
              )}
            >
              <div
                className={cn(
                  "flex flex-wrap items-baseline gap-x-3 gap-y-1 text-xs",
                  lead
                    ? "border-border text-muted-foreground border-b pb-3"
                    : "text-muted-foreground",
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
                      "text-3xl leading-[1.08] tracking-tight text-pretty xl:text-4xl",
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
                        ? "text-foreground/85 mt-2 text-base"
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
