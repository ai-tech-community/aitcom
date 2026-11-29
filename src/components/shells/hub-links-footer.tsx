import { useTranslations } from "next-intl";
import {
  SITE_LEGAL_LINKS,
  SITE_SOCIAL_LINKS,
  SITE_STUDIO_LINK,
} from "@/components/site-links";
import { Link } from "@/i18n/navigation";
import type { ShellNavGroup } from "./navigation";

const linkClass =
  "hover:text-foreground hover:underline focus-visible:ring-ring inline-flex items-center rounded-sm underline-offset-4 outline-none focus-visible:ring-2 max-sm:min-h-11";

function HubFooterLink({ href, label }: { href: string; label: string }) {
  return href.startsWith("/") ? (
    <Link href={href} className={linkClass}>
      {label}
    </Link>
  ) : (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
    >
      {label}
    </a>
  );
}

export function HubLinksFooter({
  groups,
}: {
  groups: readonly ShellNavGroup[];
}) {
  const t = useTranslations("redesign.hubSlim");
  const footer = useTranslations("footer");
  const linkGroups = [
    ...groups,
    {
      label: footer("legal"),
      items: [...SITE_LEGAL_LINKS, ...SITE_SOCIAL_LINKS, SITE_STUDIO_LINK].map(
        ({ href, label }) => ({ href, label: footer(label) }),
      ),
    },
  ];

  return (
    <footer
      className="border-border border-t print:hidden"
      data-hub-links-footer=""
    >
      <nav
        aria-label={t("footerNavigation")}
        className="hub-content-width text-muted-foreground mx-auto flex flex-wrap gap-x-3 gap-y-1 px-(--hub-content-gutter) py-2 text-xs sm:py-3"
      >
        {linkGroups.map(({ label, items: [first, ...rest] }, index) => (
          <div
            key={label}
            className="flex flex-wrap items-center gap-x-3 sm:contents"
          >
            <span
              className={
                index
                  ? "inline-flex items-center gap-x-3 sm:ms-3"
                  : "inline-flex items-center gap-x-3"
              }
            >
              <span className="text-foreground font-semibold">{label}</span>
              {first && <HubFooterLink {...first} />}
            </span>
            {rest.map(({ href, label }) => (
              <HubFooterLink key={href} href={href} label={label} />
            ))}
          </div>
        ))}
      </nav>
    </footer>
  );
}
