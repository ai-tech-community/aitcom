import { Award } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import {
  HubExtrasFrame,
  HubExtrasHeading,
} from "@/components/hub-extras/hub-extras-frame";
import type { Metadata } from "next";
import { localeAlternates, buildOgMeta } from "@/lib/metadata";
import { getTranslations } from "next-intl/server";
import { getPayloadClient } from "@/server/payload";
import { SponsorApplicationModal } from "@/components/sponsor-application-modal";
import Image from "next/image";

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Sponsors",
    description:
      "Support the AI Tech Community. Sponsor tiers, benefits, and current partners.",
    ...buildOgMeta(
      "Sponsors",
      "Support the AI Tech Community. Sponsor tiers, benefits, and current partners.",
      "Sponsors",
    ),
    alternates: await localeAlternates("/sponsors"),
  };
}

const tiers = ["bronze", "silver", "gold"] as const;
const tierLabel = {
  bronze: "tierBronze",
  silver: "tierSilver",
  gold: "tierGold",
} as const;
const tierOrder = { gold: 0, silver: 1, bronze: 2 } as const;

const benefits = [
  { key: "benefitLogo", bronze: "yes", silver: "yes", gold: "yes" },
  { key: "benefitHomepage", bronze: "no", silver: "yes", gold: "larger" },
  { key: "benefitJobs", bronze: "1", silver: "3", gold: "jobsUnlimited" },
  {
    key: "benefitChallenges",
    bronze: "challengesOne",
    silver: "challengesThree",
    gold: "challengesUnlimited",
  },
  {
    key: "benefitSponsorReward",
    bronze: "rewardNone",
    silver: "rewardText",
    gold: "rewardFull",
  },
  { key: "benefitEvents", bronze: "no", silver: "yes", gold: "coHost" },
  {
    key: "benefitNewsletter",
    bronze: "quarterly",
    silver: "monthly",
    gold: "monthlySocial",
  },
] as const;

export default async function SponsorsPage() {
  const t = await getTranslations("sponsors");
  const copy = await getTranslations("redesign.hubExtras.sponsors");
  const redesigned = isOpenCommunitiesEnabled();

  const payload = await getPayloadClient();
  const { docs: sponsors } = await payload.find({
    collection: "sponsors",
    where: { status: { equals: "active" } },
    limit: 100,
    depth: 1,
  });

  const sortedSponsors = sponsors.sort(
    (a, b) => (tierOrder[a.tier] ?? 2) - (tierOrder[b.tier] ?? 2),
  );

  return (
    <HubExtrasFrame
      width="standard"
      className="mx-auto max-w-6xl px-6 py-16 sm:px-12"
    >
      <HubExtrasHeading
        title={t("heroTitle")}
        description={t("heroDescription")}
        actions={<SponsorApplicationModal primary />}
        legacy={
          <>
            <div className="border-border border-b pb-4">
              <span className="text-muted-foreground font-mono text-xs font-medium tracking-wider">
                / {t("title").toUpperCase()}
              </span>
            </div>
            <div data-hub-intro="" className="mt-8 max-w-2xl space-y-4">
              <h1
                data-hub-page-title=""
                className="text-4xl font-semibold tracking-tight sm:text-5xl"
              >
                {t("heroTitle")}
              </h1>
              <p className="text-muted-foreground text-lg leading-relaxed">
                {t("heroDescription")}
              </p>
            </div>
          </>
        }
      />

      {/* Tier Comparison Table */}
      <section
        aria-labelledby={redesigned ? "sponsorship-tiers-heading" : undefined}
        id="sponsorship-tiers"
        className="mt-16"
        data-hub-comparison=""
        data-hub-sans=""
      >
        <div className="border-border border-b pb-4">
          <h2
            id={redesigned ? "sponsorship-tiers-heading" : undefined}
            className="text-muted-foreground font-mono text-xs font-medium tracking-wider"
          >
            / {t("tiersTitle").toUpperCase()}
          </h2>
        </div>
        <div
          className={
            redesigned ? "mt-2" : "mt-6 hidden overflow-x-auto sm:block"
          }
        >
          <table
            className={
              redesigned ? "w-full table-fixed text-sm" : "w-full text-sm"
            }
          >
            <thead>
              <tr className="border-border border-b">
                <th
                  scope={redesigned ? "col" : undefined}
                  className={
                    redesigned
                      ? "w-[37%] py-3 pr-2 text-left text-sm font-semibold sm:w-2/5"
                      : "text-muted-foreground py-3 pr-4 text-left font-mono text-xs font-medium tracking-wider"
                  }
                >
                  {redesigned ? copy("benefit") : "BENEFIT"}
                </th>
                {tiers.map((tier) => (
                  <th
                    key={tier}
                    scope={redesigned ? "col" : undefined}
                    className={
                      redesigned
                        ? "text-foreground px-1 py-3 text-center text-sm font-semibold sm:px-4 sm:text-base"
                        : "text-muted-foreground px-4 py-3 text-center font-mono text-xs font-medium tracking-wider"
                    }
                  >
                    {redesigned
                      ? t(tierLabel[tier])
                      : t(tierLabel[tier]).toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {benefits.map((row) => (
                <tr key={row.key} className="border-border border-b">
                  {redesigned ? (
                    <th
                      scope="row"
                      className="py-3 pr-2 text-left text-xs font-medium wrap-break-word sm:text-sm"
                    >
                      {t(row.key)}
                    </th>
                  ) : (
                    <td className="py-3 pr-4 font-mono text-xs">
                      {t(row.key)}
                    </td>
                  )}
                  {tiers.map((tier) => {
                    const val = row[tier];
                    const display = /^\d+$/.test(val)
                      ? val
                      : t(val as Parameters<typeof t>[0]);
                    return (
                      <td
                        key={tier}
                        className={
                          redesigned
                            ? "px-1 py-3 text-center text-xs wrap-break-word sm:px-4 sm:text-sm"
                            : "px-4 py-3 text-center font-mono text-xs"
                        }
                      >
                        {redesigned && display === "-" ? "—" : display}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!redesigned && (
          <div className="mt-6 space-y-3 sm:hidden">
            {benefits.map((row) => (
              <div
                key={row.key}
                className="border-border rounded-lg border p-3"
              >
                <p className="text-muted-foreground font-mono text-xs font-medium tracking-wider">
                  {t(row.key)}
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {tiers.map((tier) => {
                    const val = row[tier];
                    const display = /^\d+$/.test(val)
                      ? val
                      : t(val as Parameters<typeof t>[0]);
                    return (
                      <div key={tier} className="text-center">
                        <span className="text-muted-foreground font-mono text-xs tracking-wider">
                          {t(tierLabel[tier])}
                        </span>
                        <p className="mt-0.5 font-mono text-xs font-medium">
                          {display}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Publish Challenges */}
      <section className="mt-16">
        <div className="border-border border-b pb-4">
          <h2 className="text-muted-foreground font-mono text-xs font-medium tracking-wider">
            / {t("challengesTitle").toUpperCase()}
          </h2>
        </div>
        <div className="mt-8 max-w-2xl">
          <p className="text-muted-foreground text-base leading-relaxed">
            {t("challengesDescription")}
          </p>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-3">
          {(["publish", "engage", "discover"] as const).map((step, i) => (
            <div key={step} className="border-border rounded-lg border p-6">
              <span className="text-muted-foreground font-mono text-xs tracking-wider">
                0{i + 1}
              </span>
              <h3 className="mt-2 text-lg font-semibold">
                {t(`challengeSteps.${step}`)}
              </h3>
              <p className="text-muted-foreground mt-1 text-sm leading-relaxed">
                {t(`challengeSteps.${step}Desc`)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Current Sponsors */}
      <section className="mt-16">
        <div className="border-border border-b pb-4">
          <h2 className="text-muted-foreground font-mono text-xs font-medium tracking-wider">
            / {t("currentSponsors").toUpperCase()}
          </h2>
        </div>
        {sortedSponsors.length === 0 ? (
          redesigned ? (
            <EmptyState
              className="mt-6"
              icon={<Award />}
              title={t("noSponsors")}
              description={copy("emptyHelp")}
              action={
                <a
                  className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
                  href="#sponsorship-tiers"
                >
                  {t("tiersTitle")}
                </a>
              }
            />
          ) : (
            <p className="text-muted-foreground mt-8 text-center font-mono text-xs tracking-wider">
              {t("noSponsors")}
            </p>
          )
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4">
            {sortedSponsors.map((sponsor) => {
              const logo =
                typeof sponsor.logo === "object" ? sponsor.logo : null;
              return (
                <a
                  key={sponsor.id}
                  href={sponsor.website ?? "#"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border-border hover:border-foreground/30 flex flex-col items-center gap-3 rounded-lg border p-3 transition-colors sm:p-6"
                >
                  {logo?.url && (
                    <Image
                      src={logo.url}
                      alt={sponsor.name}
                      width={120}
                      height={60}
                      className="h-12 w-auto object-contain"
                    />
                  )}
                  <span className="text-sm font-medium">{sponsor.name}</span>
                  <span
                    className={
                      redesigned
                        ? "border-border text-muted-foreground rounded border px-2 py-0.5 text-xs font-medium"
                        : "border-border text-muted-foreground rounded border px-2 py-0.5 font-mono text-xs font-medium tracking-wider uppercase"
                    }
                  >
                    {redesigned ? t(tierLabel[sponsor.tier]) : sponsor.tier}
                  </span>
                </a>
              );
            })}
          </div>
        )}
      </section>

      {/* CTA */}
      {!redesigned ? (
        <section className="mt-16 flex justify-center">
          <SponsorApplicationModal />
        </section>
      ) : null}
    </HubExtrasFrame>
  );
}
