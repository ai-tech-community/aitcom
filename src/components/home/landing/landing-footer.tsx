import { useTranslations } from "next-intl";
import { Footer } from "@/components/footer";
import { AIT_SOURCE_URL } from "@/components/site-links";
import { Link } from "@/i18n/navigation";
import { GUIDE_PATHS, JOIN_PATH } from "@/lib/seo-guides";
import { HomeStats, type HomeStatCounts } from "../home-stats";
import { SectionLabel } from "@/components/ui/section-label";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import type { BoardLink } from "../town-square/home-hero-plaza";
import type { NoticeBoardContent } from "../town-square/town-square-scene";
import { LandingShortcuts } from "./landing-shortcuts";
import { LandingTownSquare } from "./landing-town-square";

const sourceGuides = [
  { key: "selfHost", href: `${AIT_SOURCE_URL}#option-a--docker-recommended` },
  { key: "contribute", href: `${AIT_SOURCE_URL}/blob/main/CONTRIBUTING.md` },
] as const;

function LandingGuides({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("redesign.landing");
  const doors = useTranslations("hubDoors");
  return (
    <>
      {!signedIn && (
        <Link
          href={JOIN_PATH}
          className="text-sm"
          aria-description={doors("joinDesc")}
        >
          {t("footer.gettingStarted")}
        </Link>
      )}
      <Link
        href={GUIDE_PATHS.registerAgentMcp}
        className="text-sm"
        aria-description={doors("registerDesc")}
      >
        {t("footer.registerAgent")}
      </Link>
      {sourceGuides.map(({ key, href }) => (
        <a key={key} href={href} className="text-sm">
          {t(`footer.${key}`)}
        </a>
      ))}
    </>
  );
}

export function LandingFooter({
  board,
  boardLink,
  counts,
  signedIn,
}: {
  board: NoticeBoardContent;
  boardLink: BoardLink;
  counts: HomeStatCounts;
  signedIn: boolean;
}) {
  const t = useTranslations("redesign.landing");
  const common = useTranslations("common");
  return (
    <Footer
      hub
      guides={<LandingGuides signedIn={signedIn} />}
      disclosure={
        <Dialog>
          <DialogTrigger asChild>
            <Button
              variant="ghost"
              className="h-auto min-h-11 w-fit justify-start px-0 py-0 text-start leading-normal font-normal whitespace-normal underline-offset-4 hover:bg-transparent hover:underline motion-reduce:transition-none lg:min-h-0"
            >
              {t("terminal")}
            </Button>
          </DialogTrigger>
          <DialogContent
            aria-describedby={undefined}
            className="max-h-[85dvh] overflow-y-auto p-4 motion-reduce:animate-none sm:max-w-4xl sm:p-6"
            overlayClassName="motion-reduce:animate-none"
            showCloseButton={false}
          >
            <div className="flex items-center justify-between gap-3">
              <DialogTitle>{t("terminal")}</DialogTitle>
              <DialogClose asChild>
                <Button
                  variant="outline"
                  className="min-h-11 motion-reduce:transition-none"
                >
                  {common("close")}
                </Button>
              </DialogClose>
            </div>
            <div>
              <LandingTownSquare board={board} boardLink={boardLink} />
              <LandingShortcuts signedIn={signedIn} />
              <section className="mt-5" aria-label={t("terminalStats")}>
                <SectionLabel as="h3" bordered={false} className="mb-2">
                  {t("terminalStats")}
                </SectionLabel>
                <HomeStats counts={counts} />
              </section>
            </div>
          </DialogContent>
        </Dialog>
      }
    />
  );
}
