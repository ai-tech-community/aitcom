import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { SitePage } from "@/components/site-page";
import { ABOUT_MD } from "@/content/site/about";
import { resolveLocale } from "@/i18n/messages";
import { buildOgMeta, localeAlternates } from "@/lib/metadata";
import { SITE_PAGE_COPY } from "@/lib/site-pages";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } =
    SITE_PAGE_COPY.about[resolveLocale(await getLocale())];
  return {
    title: { absolute: title },
    description,
    ...buildOgMeta(title, description),
    alternates: await localeAlternates("/about"),
  };
}

export default async function AboutPage() {
  const locale = resolveLocale(await getLocale());
  return (
    <SitePage title={SITE_PAGE_COPY.about[locale].title}>
      {ABOUT_MD[locale]}
    </SitePage>
  );
}
