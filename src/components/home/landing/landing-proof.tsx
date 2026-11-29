import { Bot, CodeXml, Languages, Server } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { displayStatKeys, type HomeStatCounts } from "../home-stats";

const facts = [
  { icon: CodeXml, key: "proofLicense" },
  { icon: Server, key: "proof.selfHost" },
  { icon: Languages, key: "proofLanguages" },
  { icon: Bot, key: "proof.mcp" },
] as const;

export function LandingProof({ counts }: { counts: HomeStatCounts }) {
  const t = useTranslations("redesign.landing");
  const format = useFormatter();
  const labels = displayStatKeys(counts);
  return (
    <section aria-label={t("proof.label")} className="border-border border-t">
      <div className="landing-width py-11 sm:py-16">
        <div className="border-border mx-auto max-w-4xl border-y">
          {labels.length > 0 && (
            <p
              data-testid="home-stats"
              className="border-border border-b px-2 py-6 text-center text-lg leading-snug font-medium tracking-tight text-balance sm:px-8 sm:py-8 sm:text-3xl lg:text-4xl"
            >
              {t.rich("proof.statement", {
                activity: () =>
                  format.list(
                    labels.map((key) => (
                      <span key={key} className="min-[360px]:whitespace-nowrap">
                        {t.rich(`proof.counts.${key}`, {
                          count: counts[key],
                          number: (value) => (
                            <strong
                              data-stat={key}
                              className="text-[1.45em] leading-none font-semibold tabular-nums"
                            >
                              {value}
                            </strong>
                          ),
                        })}
                      </span>
                    )),
                  ),
              })}
            </p>
          )}
          <ul className="text-foreground/85 grid grid-cols-2 text-center text-xs leading-snug font-medium max-sm:tracking-tight sm:grid-cols-4 sm:text-sm">
            {facts.map(({ icon: Icon, key }) => (
              <li
                key={key}
                className="border-border flex min-w-0 flex-col items-center justify-center gap-1.5 px-1 py-3 max-sm:odd:border-e max-sm:nth-[-n+2]:border-b sm:flex-row sm:gap-2 sm:px-3 sm:py-4 sm:not-last:border-e"
              >
                <Icon aria-hidden className="size-3.5 shrink-0 sm:size-4" />
                <span className="text-balance">{t(key)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
