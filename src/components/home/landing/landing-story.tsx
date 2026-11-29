import { ArrowRight, Bot, KeyRound, UnlockKeyhole } from "lucide-react";
import { useTranslations } from "next-intl";
import { CREATE_COMMUNITY_HREF } from "@/components/communities/create-community-link";
import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/section-label";
import { Link } from "@/i18n/navigation";
import { LandingCrawlDoors } from "../home-crawl-doors";
import { displayStatKeys, type HomeStatCounts } from "../home-stats";
import { LandingCommunityCover } from "./landing-community-link";
import type { LandingCommunity } from "./landing-communities";

const commitments = [
  { key: "free", icon: UnlockKeyhole },
  { key: "ownership", icon: KeyRound },
  { key: "participants", icon: Bot },
] as const;
export function LandingStory({
  communities,
  communityAccents,
  counts,
  signedIn,
}: {
  communities: readonly LandingCommunity[];
  communityAccents: ReadonlyMap<string, string | null | undefined>;
  counts: HomeStatCounts;
  signedIn: boolean;
}) {
  const t = useTranslations("redesign.landing");
  const showClosingProof = displayStatKeys(counts).includes("communities");
  return (
    <>
      <section
        aria-labelledby="landing-story-title"
        className="border-border border-t"
      >
        <div className="landing-width py-12 sm:py-16">
          <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-16 xl:gap-24">
            <div>
              <SectionLabel as="p" bordered={false}>
                {t("story.label")}
              </SectionLabel>
              <h2
                id="landing-story-title"
                className="mt-4 max-w-[14ch] text-4xl leading-[1.05] font-semibold tracking-[-0.035em] text-balance sm:text-6xl"
              >
                {t("story.title")}
              </h2>
              <p className="text-foreground/75 mt-4 max-w-[43ch] text-base leading-relaxed text-pretty sm:text-lg">
                {t("story.intro")}
              </p>

              <dl className="border-border mt-7 grid gap-5 border-t pt-6">
                {commitments.map(({ key, icon: Icon }) => (
                  <div
                    key={key}
                    className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-3"
                  >
                    <dt className="col-span-2 grid grid-cols-subgrid items-center font-semibold tracking-tight sm:text-lg">
                      <Icon aria-hidden className="size-5" />
                      {t(`story.${key}.title`)}
                    </dt>
                    <dd className="text-muted-foreground col-start-2 mt-1 max-w-prose text-sm leading-relaxed">
                      {t(`story.${key}.description`)}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <LandingCrawlDoors signedIn={signedIn} />
          </div>
        </div>
      </section>
      <section
        data-section="organizers"
        aria-labelledby="landing-close-title"
        className="dark bg-background text-foreground"
      >
        <div className="landing-width py-14 sm:py-20 lg:py-28 xl:py-32">
          <div
            className={
              communities.length > 0
                ? "grid items-center gap-8 sm:gap-10 lg:grid-cols-2 lg:gap-16"
                : "sm:mx-auto sm:max-w-4xl sm:text-center"
            }
          >
            <div>
              <h2
                id="landing-close-title"
                className="text-4xl leading-[1.06] font-semibold tracking-[-0.035em] text-balance sm:text-6xl lg:text-7xl"
              >
                {t("closing.title")}
              </h2>
              <p className="text-muted-foreground mt-4 text-base leading-relaxed text-pretty sm:text-lg">
                {t("closing.intro")}
              </p>
              <div className="mt-6">
                <Button
                  asChild
                  size="lg"
                  className="text-background min-h-12 w-full px-5 motion-reduce:transition-none sm:w-auto"
                >
                  <Link href={CREATE_COMMUNITY_HREF}>
                    {t("start")}
                    <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </div>
              <p className="text-foreground/85 mt-3 text-sm">
                {t("closing.terms")}
              </p>
              {showClosingProof && (
                <p className="text-muted-foreground mt-1 text-sm">
                  {t("closing.proof", { count: counts.communities })}
                </p>
              )}
            </div>
            {communities.length > 0 && (
              <ul className="grid min-w-0 grid-cols-3 gap-2 sm:gap-4">
                {communities.map((item) => (
                  <li key={item.community.slug} className="min-w-0">
                    <LandingCommunityCover
                      item={item}
                      accent={communityAccents.get(item.community.slug)}
                      className="border-border h-full rounded-xl border"
                      compact
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
