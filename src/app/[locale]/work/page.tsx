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
  const [t, query] = await Promise.all([
    getTranslations("portfolio"),
    searchParams,
  ]);
  return (
    <div className="mx-auto max-w-6xl space-y-7 px-4 py-10 sm:px-8">
      <h1 className="text-4xl font-semibold">{t("explore")}</h1>
      <PortfolioList available={query.hire === "1"} pageValue={query.page} />
    </div>
  );
}
