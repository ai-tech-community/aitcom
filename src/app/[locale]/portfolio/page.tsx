import { getTranslations } from "next-intl/server";
import { buildOgMeta, localeAlternates } from "@/lib/metadata";
import {
  PORTFOLIOS_HREF,
  readPortfolioIntent,
  type PortfolioSearchParams,
} from "@/lib/portfolio-routes";
import { PortfolioList } from "@/components/portfolio/portfolio-list";

export async function generateMetadata() {
  const t = await getTranslations("portfolio");
  const title = t("explore");
  const description = t("intro");
  return {
    title,
    description,
    ...buildOgMeta(title, description),
    alternates: await localeAlternates(PORTFOLIOS_HREF),
  };
}
export default async function ExploreWork({
  searchParams,
}: {
  searchParams: Promise<PortfolioSearchParams>;
}) {
  const query = await searchParams;
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-10">
      <PortfolioList
        available={query.hire === "1"}
        pageValue={query.page}
        intent={readPortfolioIntent(query)}
      />
    </div>
  );
}
