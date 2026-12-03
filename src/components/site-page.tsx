import { GuideMarkdown } from "@/components/guides/guide-markdown";
import { HubPageHeader } from "@/components/shells/hub-page-header";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";

/** A plain information page about the site, written in markdown. */
export function SitePage({
  title,
  children,
}: {
  title: string;
  children: string;
}) {
  const redesigned = isOpenCommunitiesEnabled();
  return (
    <article
      className={
        redesigned ? "w-full" : "mx-auto w-full max-w-6xl px-6 py-12 sm:px-12"
      }
    >
      <HubPageHeader title={title} />
      <GuideMarkdown redesigned={redesigned} className="mt-8">
        {children}
      </GuideMarkdown>
    </article>
  );
}
