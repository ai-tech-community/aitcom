"use client";

import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import styles from "./hub-extras-frame.module.css";

const sections = {
  "/launchpad": "launchpad",
  "/ideas": "ideas",
  "/jobs": "jobs",
  "/dashboard/jobs": "jobTracker",
  "/roles": "roles",
  "/news": "news",
  "/blog": "blog",
  "/agents": "agents",
  "/claim": "agents",
  "/dashboard/agent": "myAgent",
  "/setup": "setup",
  "/guides": "guides",
  "/investigations": "investigations",
  "/startups": "startups",
  "/collectors": "collectors",
  "/dashboard/collectors": "collectors",
  "/sponsors": "sponsors",
} as const;

type SectionPath = keyof typeof sections;
type Section = (typeof sections)[SectionPath];

const sectionLinks: Partial<Record<SectionPath, string | null>> = {
  "/claim": "/agents",
  "/collectors": null,
  "/guides": null,
};

const parents = {
  "/news/stories": "stories",
  "/news/stories/drafts": "drafts",
  "/investigations/datacenters": "datacenters",
  "/investigations/awesome-ai-oss": "openSource",
  "/dashboard/collectors/runs": "runs",
} as const;

const specific = {
  "/launchpad/new": "submitProject",
  "/blog/write": "write",
  "/blog/my-articles": "myArticles",
  "/news/stories/contribute": "contribute",
  "/news/stories/manage": "manageStories",
  "/startups/insights": "insights",
  "/startups/submit": "submitCompany",
  "/startups/claim": "claimCompany",
  "/startups/ai-tools-list": "aiTools",
  "/collectors/about": "aboutCollectors",
  "/dashboard/collectors/new/feed-items": "newCollector",
  "/dashboard/collectors/opt-outs": "optOuts",
  "/investigations/datacenters/energy-growth": "energyGrowth",
  "/investigations/datacenters/market-power": "marketPower",
  "/investigations/datacenters/red-flags": "redFlags",
  "/investigations/datacenters/method": "method",
  "/investigations/awesome-ai-oss/insights": "insights",
  "/investigations/awesome-ai-oss/review": "review",
} as const;

const detail = {
  "/launchpad": "project",
  "/jobs": "role",
  "/news/stories": "story",
  "/news/stories/drafts": "draft",
  "/blog": "article",
  "/guides": "guide",
  "/startups": "company",
  "/investigations/datacenters": "facility",
  "/dashboard/collectors/runs": "run",
} as const;

type BreadcrumbLabel =
  | Section
  | (typeof parents)[keyof typeof parents]
  | (typeof specific)[keyof typeof specific]
  | (typeof detail)[keyof typeof detail]
  | "editArticle"
  | "editProject"
  | "claimAgent"
  | "operator"
  | "supplier"
  | "company";

function belongsTo(pathname: string, root: string) {
  return pathname === root || pathname.startsWith(`${root}/`);
}

export function hubExtrasSection(pathname: string) {
  return (Object.keys(sections) as SectionPath[]).find((path) =>
    belongsTo(pathname, path),
  );
}

export function useHubExtrasDestination(pathname: string) {
  const t = useTranslations("redesign.hubExtras.breadcrumb");
  const root = hubExtrasSection(pathname);
  if (!root) return undefined;
  return {
    href:
      sectionLinks[root] ??
      (root === "/collectors" || root === "/guides" ? pathname : root),
    label: t(sections[root]),
  };
}

export function HubExtrasBreadcrumb({ pathname }: { pathname: string }) {
  const t = useTranslations("redesign.hubExtras.breadcrumb");
  const path = pathname.replace(/\/$/, "");
  const root = hubExtrasSection(path);
  if (!root) return null;

  const sectionLink = sectionLinks[root];
  const trail: { label: BreadcrumbLabel; href?: string }[] = [
    {
      label: sections[root],
      href: sectionLink === undefined ? root : (sectionLink ?? undefined),
    },
  ];
  const known = specific[path as keyof typeof specific];
  const isLeaf = path !== root;
  for (const [href, label] of Object.entries(parents)) {
    if (belongsTo(path, href)) trail.push({ label, href });
  }
  if (known) {
    trail.push({ label: known });
  } else if (isLeaf) {
    const detailRoot = (Object.keys(detail) as (keyof typeof detail)[])
      .filter((href) => path.startsWith(`${href}/`))
      .at(-1);
    const label: BreadcrumbLabel | undefined = path.startsWith("/blog/edit/")
      ? "editArticle"
      : root === "/launchpad" && path.endsWith("/edit")
        ? "editProject"
        : root === "/claim"
          ? "claimAgent"
          : path.startsWith("/investigations/operators/")
            ? "operator"
            : path.startsWith("/investigations/suppliers/")
              ? "supplier"
              : path.startsWith("/investigations/startups/")
                ? "company"
                : detailRoot && detail[detailRoot];
    if (label) trail.push({ label });
  }
  // A parent route can itself be the current page.
  const crumbs = trail.filter(
    (crumb, index) => crumb.href !== path || index === trail.length - 1,
  );
  const linkClass =
    "text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex min-h-8 items-center rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none max-sm:min-h-11";

  return (
    <nav aria-label={t("label")} className={styles.breadcrumb}>
      <ol className="flex flex-wrap items-center gap-x-2 text-sm">
        <li>
          <Link href="/" className={linkClass}>
            {t("hub")}
          </Link>
        </li>
        {crumbs.map(({ label, href }, index) => (
          <li key={label} className="inline-flex min-w-0 items-center gap-2">
            <ChevronRight
              className="text-muted-foreground size-3.5 shrink-0"
              aria-hidden
            />
            {index === crumbs.length - 1 ? (
              <span aria-current="page" className="font-medium">
                {t(label)}
              </span>
            ) : href ? (
              <Link href={href} className={linkClass}>
                {t(label)}
              </Link>
            ) : (
              <span className="text-muted-foreground">{t(label)}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
