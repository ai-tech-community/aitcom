"use client";

import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";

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

function hubExtrasSection(pathname: string) {
  return (Object.keys(sections) as SectionPath[]).find((path) =>
    belongsTo(pathname, path),
  );
}

export type HubCrumb = { label: string; href?: string };

export function useHubExtrasTrail(pathname: string) {
  const t = useTranslations("redesign.hubExtras.breadcrumb");
  const path = pathname.replace(/\/$/, "");
  const root = hubExtrasSection(path);
  if (!root) return [];

  const sectionLink = sectionLinks[root];
  const trail: { label: BreadcrumbLabel; href?: string }[] = [
    {
      label: sections[root],
      href: sectionLink === undefined ? root : (sectionLink ?? undefined),
    },
  ];
  const known = specific[path as keyof typeof specific];
  const isLeaf = path !== root;
  if (path.startsWith("/investigations/startups/")) {
    trail.push({ label: "startups", href: "/startups" });
  }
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
  return trail
    .filter((crumb, index) => crumb.href !== path || index === trail.length - 1)
    .map(({ label, href }) => ({ key: label, label: t(label), href }));
}

export function HubBreadcrumb({ trail }: { trail: readonly HubCrumb[] }) {
  const t = useTranslations("redesign.hubExtras.breadcrumb");
  if (trail.length < 2) return null;
  const linkClass =
    "text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex min-h-8 items-center rounded-sm underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none max-sm:min-h-11";

  return (
    <nav aria-label={t("label")} className="mb-3">
      <ol className="flex flex-wrap items-center gap-x-2 text-sm">
        <li>
          <Link href="/" className={linkClass}>
            {t("hub")}
          </Link>
        </li>
        {trail.map(({ label, href }, index) => (
          <li key={label} className="inline-flex min-w-0 items-center gap-2">
            <ChevronRight
              className="text-muted-foreground size-3.5 shrink-0"
              aria-hidden
            />
            {index === trail.length - 1 ? (
              <span aria-current="page" className="font-medium">
                {label}
              </span>
            ) : href ? (
              <Link href={href} className={linkClass}>
                {label}
              </Link>
            ) : (
              <span className="text-muted-foreground">{label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
