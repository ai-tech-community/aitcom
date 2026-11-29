"use client";

import { ArrowUpRight, Globe } from "lucide-react";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "@/components/language-switcher";
import { SITE_SOCIAL_LINKS, SITE_STUDIO_LINK } from "@/components/site-links";
import { SectionLabel } from "@/components/ui/section-label";
import { moveGroupFocus, ShellNavLink } from "./shell-navigation";

export function CommunitySiteLinks({
  onNavigate,
  showLanguage = false,
  legalLabel,
  connectLabel,
}: {
  onNavigate?: () => void;
  showLanguage?: boolean;
  legalLabel?: string;
  connectLabel?: string;
}) {
  const footer = useTranslations("footer");
  const legal = [
    { href: "/privacy", label: footer("privacy") },
    { href: "/terms", label: footer("terms") },
    { href: "/security", label: footer("security") },
  ];
  const links = [
    ...SITE_SOCIAL_LINKS.map(({ href, label }) => ({
      href,
      label: footer(label),
    })),
    {
      href: SITE_STUDIO_LINK.href,
      label: footer("studio", { name: footer(SITE_STUDIO_LINK.label) }),
    },
  ];

  return (
    <div className="border-border mt-4 space-y-4 border-t pt-4">
      <nav
        aria-label={legalLabel ?? footer("legal")}
        onKeyDown={moveGroupFocus}
      >
        <SectionLabel as="h3" bordered={false} className="px-3 pb-1">
          {footer("legal")}
        </SectionLabel>
        {legal.map((item) => (
          <ShellNavLink key={item.href} item={item} onNavigate={onNavigate} />
        ))}
      </nav>
      <nav
        aria-label={connectLabel ?? footer("connect")}
        onKeyDown={moveGroupFocus}
      >
        <SectionLabel as="h3" bordered={false} className="px-3 pb-1">
          {footer("connect")}
        </SectionLabel>
        {links.map(({ href, label }) => (
          <a
            key={href}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-foreground/75 hover:bg-secondary/60 hover:text-foreground focus-visible:ring-ring flex min-h-11 items-center justify-between gap-2.5 rounded-md px-3 text-sm font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset"
          >
            {label}
            <ArrowUpRight className="size-4 shrink-0" aria-hidden />
          </a>
        ))}
      </nav>
      {showLanguage ? (
        <div className="flex items-center gap-2 px-3">
          <Globe
            className="text-muted-foreground size-4 shrink-0"
            aria-hidden
          />
          <LanguageSwitcher compact />
        </div>
      ) : null}
      <div className="text-muted-foreground space-y-2 px-3 pb-2 text-xs">
        <p>{footer("description")}</p>
        <p>{footer("copyright", { year: new Date().getFullYear() })}</p>
      </div>
    </div>
  );
}
