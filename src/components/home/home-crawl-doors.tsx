import { ArrowRight, BookOpen } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { SectionLabel } from "@/components/ui/section-label";
import { AWESOME_AI_OSS_PATH } from "@/lib/investigations/awesome-ai-oss";
import { GUIDE_PATHS, JOIN_PATH } from "@/lib/seo-guides";

export type HubDoorsKey =
  | "kicker"
  | "joinLabel"
  | "joinDesc"
  | "registerLabel"
  | "registerDesc"
  | "registryLabel"
  | "registryDesc"
  | "agentReadyLabel"
  | "agentReadyDesc"
  | "awesomeLabel"
  | "awesomeDesc";

export const HOME_CRAWL_DOORS = [
  {
    href: JOIN_PATH,
    labelKey: "joinLabel",
    descKey: "joinDesc",
  },
  {
    href: GUIDE_PATHS.registerAgentMcp,
    labelKey: "registerLabel",
    descKey: "registerDesc",
  },
  {
    href: GUIDE_PATHS.mcpRegistryVsHub,
    labelKey: "registryLabel",
    descKey: "registryDesc",
  },
  {
    href: GUIDE_PATHS.agentReadyCommunity,
    labelKey: "agentReadyLabel",
    descKey: "agentReadyDesc",
  },
  {
    href: AWESOME_AI_OSS_PATH,
    labelKey: "awesomeLabel",
    descKey: "awesomeDesc",
  },
] as const;

/**
 * "/ START HERE" list of hard links for people new to the site. Guests only:
 * a signed-in member already joined, and gets the getting-started reminder
 * instead. Crawlers are guests, so the links stay crawlable from /en and /nl.
 */
export function HomeCrawlDoors({
  t,
  signedIn = false,
}: {
  t: (key: HubDoorsKey) => string;
  signedIn?: boolean;
}) {
  if (signedIn) return null;
  return (
    <section
      aria-labelledby="start-here-title"
      className="hub-page-column px-6 py-12 sm:px-12"
    >
      <SectionLabel id="start-here-title" className="pb-4">
        {t("kicker")}
      </SectionLabel>

      <div className="mt-2">
        {HOME_CRAWL_DOORS.map((door) => (
          <Link
            key={door.href}
            href={door.href}
            className="border-border hover:bg-secondary/50 flex flex-col gap-1 border-b px-4 py-3.5 transition-colors sm:flex-row sm:items-baseline sm:gap-6"
          >
            <span className="text-base leading-snug font-medium sm:w-72 sm:shrink-0">
              {t(door.labelKey)}
            </span>
            <span className="text-muted-foreground text-sm leading-relaxed">
              {t(door.descKey)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export function LandingCrawlDoors({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("redesign.landing");
  const doors = useTranslations("hubDoors");
  return (
    <nav
      aria-labelledby="landing-start-here"
      className="bg-secondary/60 border-border min-w-0 rounded-xl border p-5 sm:p-8"
    >
      <h3
        id="landing-start-here"
        className="flex items-center gap-3 text-2xl font-semibold tracking-tight"
      >
        <BookOpen aria-hidden className="size-6 shrink-0" />
        {t("story.guides")}
      </h3>
      <ul className="border-border divide-border mt-5 divide-y border-t">
        {HOME_CRAWL_DOORS.filter(
          ({ href }) => !signedIn || href !== JOIN_PATH,
        ).map(({ href, labelKey, descKey }) => (
          <li key={href}>
            <Link
              href={href}
              className="group focus-visible:ring-ring grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 gap-y-1 rounded-sm py-4 focus-visible:ring-2 focus-visible:outline-none"
              aria-labelledby={`landing-guide-${labelKey}`}
              aria-describedby={`landing-guide-${descKey}`}
            >
              <span
                id={`landing-guide-${labelKey}`}
                className="leading-snug font-semibold underline-offset-4 group-hover:underline"
              >
                {doors(labelKey)}
              </span>
              <ArrowRight aria-hidden className="size-4 self-center" />
              <span
                id={`landing-guide-${descKey}`}
                className="text-muted-foreground text-sm leading-relaxed"
              >
                {doors(descKey)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
