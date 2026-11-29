import { ArrowRight, ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { CREATE_COMMUNITY_HREF } from "@/components/communities/create-community-link";
import { AIT_GITHUB_URL } from "@/components/site-links";
import { Button } from "@/components/ui/button";
import { MoreLink } from "@/components/ui/more-link";
import { Link } from "@/i18n/navigation";

export function LandingHero({ preview }: { preview: ReactNode }) {
  const t = useTranslations("redesign.landing");

  return (
    <section
      aria-labelledby="landing-title"
      className="landing-width pt-9 pb-12 sm:pt-14 sm:pb-16 lg:pt-20 lg:pb-20"
    >
      <div className="grid min-w-0 items-start gap-5 sm:gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12 xl:gap-16">
        <div className="min-w-0">
          <h1
            id="landing-title"
            className="text-[clamp(3rem,6vw,5.5rem)] leading-[0.99] font-semibold tracking-[-0.055em] wrap-anywhere"
          >
            {t("title")}
          </h1>
          <p className="text-foreground/75 mt-4 max-w-[38ch] text-base leading-relaxed text-pretty sm:mt-5 sm:text-lg">
            <strong className="text-foreground font-semibold">
              {t("promise")}
            </strong>{" "}
            {t("intro")}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 sm:mt-7 sm:gap-x-5">
            <Button
              asChild
              size="lg"
              className="text-foreground dark:text-background min-h-12 px-5 motion-reduce:transition-none"
            >
              <Link href={CREATE_COMMUNITY_HREF}>
                {t("start")}
                <ArrowRight aria-hidden />
              </Link>
            </Button>
            <MoreLink
              href="/communities"
              className="text-foreground min-h-11 font-sans text-sm font-medium tracking-normal hover:underline"
            >
              {t("explore")}
            </MoreLink>
          </div>
          <div className="border-border mt-3 max-w-[30rem] border-t pt-1 sm:mt-7">
            <div className="text-foreground/75 flex flex-wrap items-center gap-x-2 text-sm">
              <a
                href={AIT_GITHUB_URL}
                className="text-foreground inline-flex min-h-11 items-center gap-1.5 rounded-sm font-medium underline-offset-4 hover:underline"
              >
                {t("proofSource")}
                <ArrowUpRight aria-hidden className="size-3.5" />
              </a>
              <span aria-hidden>·</span>
              <span>{t("proofLicense")}</span>
            </div>
          </div>
        </div>

        {preview}
      </div>
    </section>
  );
}
