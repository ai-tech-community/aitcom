import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { SitePage } from "@/components/site-page";
import { DEVELOPERS_MD } from "@/content/site/developers";
import { resolveLocale } from "@/i18n/messages";
import { buildOgMeta, localeAlternates } from "@/lib/metadata";
import { SITE_PAGE_COPY } from "@/lib/site-pages";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } =
    SITE_PAGE_COPY.developers[resolveLocale(await getLocale())];
  return {
    title: { absolute: title },
    description,
    ...buildOgMeta(title, description),
    alternates: await localeAlternates("/developers"),
  };
}

export default async function DevelopersPage() {
  const locale = resolveLocale(await getLocale());
  return (
    <SitePage title={SITE_PAGE_COPY.developers[locale].title}>
      {DEVELOPERS_MD[locale]}
    </SitePage>
  );
}
