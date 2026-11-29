import Image from "next/image";
import { MoreLink } from "@/components/ui/more-link";
import { cn } from "@/lib/utils";
import type { HomeSponsor } from "../sponsors/home-sponsor";
import { ArrowUpRight, Bot, CodeXml, Languages, Server } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { displayStatKeys, type HomeStatCounts } from "../home-stats";

const facts = [
  { icon: CodeXml, key: "proofLicense" },
  { icon: Server, key: "proof.selfHost" },
  { icon: Languages, key: "proofLanguages" },
  { icon: Bot, key: "proof.mcp" },
] as const;

export function LandingProof({
  counts,
  sponsors,
}: {
  counts: HomeStatCounts;
  sponsors: readonly HomeSponsor[];
}) {
  const t = useTranslations("redesign.landing");
  const stat = useTranslations("homeStats");
  const sponsorCopy = useTranslations("homeSponsors");
  const format = useFormatter();
  const keys = displayStatKeys(counts);
  return (
    <section
      data-section="community-impact"
      aria-label={t("proof.label")}
      className="border-border border-y"
    >
      <div className="landing-width py-10 sm:py-16">
        <div
          className={cn(
            "grid overflow-hidden rounded-2xl",
            keys.length > 0 &&
              sponsors.length > 0 &&
              "lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]",
          )}
        >
          {keys.length > 0 && (
            <div className="bg-primary p-6 text-black sm:p-10">
              <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">
                {t("proof.heading")}
              </h2>
              <dl
                data-testid="home-stats"
                className="mt-6 grid grid-cols-2 gap-x-6 sm:mt-8 sm:gap-x-10"
              >
                {keys.map((key) => (
                  <div
                    key={key}
                    className="flex min-w-0 flex-col-reverse items-start border-t border-current/35 py-4 sm:py-5"
                  >
                    <dt className="mt-1 text-sm font-medium sm:text-base">
                      {stat(key)}
                    </dt>
                    <dd
                      data-stat={key}
                      className="text-5xl leading-none font-semibold tracking-[-0.04em] tabular-nums sm:text-6xl"
                    >
                      {format.number(counts[key])}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {sponsors.length > 0 && (
            <div className="bg-foreground text-background flex min-w-0 flex-col items-start p-6 sm:p-10">
              <h2 className="text-2xl font-semibold tracking-tight">
                {sponsorCopy("title")}
              </h2>
              <ul className="my-auto w-full space-y-4 py-8">
                {sponsors.map((sponsor) => {
                  const identity = (
                    <>
                      {sponsor.logoUrl && (
                        <Image
                          src={sponsor.logoUrl}
                          alt=""
                          width={80}
                          height={80}
                          className="size-16 shrink-0 rounded-lg bg-white object-contain p-1 sm:size-20"
                        />
                      )}
                      <span className="min-w-0 text-2xl leading-tight font-semibold tracking-tight wrap-anywhere sm:text-3xl">
                        {sponsor.name}
                      </span>
                    </>
                  );
                  return (
                    <li key={sponsor.id}>
                      {sponsor.href ? (
                        <a
                          href={sponsor.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-h-11 w-fit items-center gap-4 rounded-sm underline-offset-4 hover:underline focus-visible:outline-2"
                        >
                          {identity}
                          <ArrowUpRight
                            aria-hidden
                            className="size-4 shrink-0"
                          />
                        </a>
                      ) : (
                        <div className="flex items-center gap-4">
                          {identity}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              <div className="w-full border-t border-current/30 pt-3">
                <MoreLink
                  href="/sponsors"
                  className="min-h-11 font-sans text-sm font-medium tracking-normal text-inherit hover:text-inherit hover:underline focus-visible:ring-current"
                >
                  {sponsorCopy("become")}
                </MoreLink>
              </div>
            </div>
          )}
        </div>
        <ul
          aria-label={t("proof.label")}
          className="grid grid-cols-2 gap-x-4 gap-y-3 py-5 sm:flex sm:flex-wrap sm:justify-between"
        >
          {facts.map(({ icon: Icon, key }) => (
            <li key={key} className="flex items-center gap-2 text-sm">
              <Icon
                aria-hidden
                className="text-muted-foreground size-4 shrink-0"
              />
              {t(key)}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
