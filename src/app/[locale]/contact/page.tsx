import type { Metadata } from "next";
import { getLocale } from "next-intl/server";

import { SitePage } from "@/components/site-page";
import { CONTACT_MD } from "@/content/site/contact";
import { resolveLocale } from "@/i18n/messages";
import { buildOgMeta, localeAlternates } from "@/lib/metadata";
import { SITE_PAGE_COPY } from "@/lib/site-pages";

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } =
    SITE_PAGE_COPY.contact[resolveLocale(await getLocale())];
  return {
    title: { absolute: title },
    description,
    ...buildOgMeta(title, description),
    alternates: await localeAlternates("/contact"),
  };
}

export default async function ContactPage() {
  const locale = resolveLocale(await getLocale());
  return (
    <SitePage title={SITE_PAGE_COPY.contact[locale].title}>
      {CONTACT_MD[locale]}
    </SitePage>
  );
}
