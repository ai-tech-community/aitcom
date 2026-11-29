"use client";

import { ArrowUpRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { SectionLabel } from "@/components/ui/section-label";
import { ShellNavLink } from "./shell-navigation";

export function CommunitySiteLinks({ onNavigate }: { onNavigate: () => void }) {
  const t = useTranslations("redesign.communityRail");
  const footer = useTranslations("footer");
  const legal = [
    { href: "/privacy", label: footer("privacy") },
    { href: "/terms", label: footer("terms") },
    { href: "/security", label: footer("security") },
  ];
  const links = [
    { href: "https://github.com/ai-tech-community", label: t("github") },
    { href: "https://discord.gg", label: t("discord") },
    { href: "https://x.com", label: t("x") },
    { href: "https://linkedin.com", label: t("linkedin") },
    { href: "https://klevox.com", label: t("studio") },
  ];

  return (
    <div className="border-border mt-4 space-y-4 border-t pt-4">
      <section>
        <SectionLabel as="h3" bordered={false} className="px-3 pb-1">
          {footer("legal")}
        </SectionLabel>
        {legal.map((item) => (
          <ShellNavLink key={item.href} item={item} onNavigate={onNavigate} />
        ))}
      </section>
      <section>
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
      </section>
      <div className="text-muted-foreground space-y-2 px-3 pb-2 text-xs">
        <p>{footer("description")}</p>
        <p>{footer("copyright", { year: new Date().getFullYear() })}</p>
      </div>
    </div>
  );
}
