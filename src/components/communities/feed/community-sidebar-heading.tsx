import { MoreLink } from "@/components/ui/more-link";
import { SectionLabel } from "@/components/ui/section-label";

export function CommunitySidebarHeading({
  title,
  linkHref,
  linkLabel,
}: {
  title: string;
  linkHref?: string;
  linkLabel?: string;
}) {
  return (
    <div className="border-border flex flex-wrap items-center justify-between gap-x-3 border-b pb-2">
      <SectionLabel bordered={false}>{title}</SectionLabel>
      {linkHref && linkLabel ? (
        <MoreLink href={linkHref}>{linkLabel}</MoreLink>
      ) : null}
    </div>
  );
}
