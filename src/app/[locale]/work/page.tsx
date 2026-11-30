import { getTranslations } from "next-intl/server";
import { PortfolioList } from "@/components/portfolio/portfolio-list";

export async function generateMetadata() {
  const t = await getTranslations("portfolio");
  return { title: t("explore") };
}
export default async function ExploreWork({
  searchParams,
}: {
  searchParams: Promise<{ hire?: string; page?: string }>;
}) {
  const query = await searchParams;
  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-10">
      <PortfolioList available={query.hire === "1"} pageValue={query.page} />
    </div>
  );
}
