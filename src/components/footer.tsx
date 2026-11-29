"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ChevronDown, Github, Linkedin, MessageCircle, X } from "lucide-react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { AitLogo } from "@/components/ait-logo";
import {
  SITE_LEGAL_LINKS,
  SITE_SOCIAL_LINKS,
  SITE_STUDIO_LINK,
} from "@/components/site-links";
import { SectionLabel } from "@/components/ui/section-label";
import { cn } from "@/lib/utils";

const navigationLinks = {
  home: "/",
  events: "/events",
  roles: "/roles",
  jobs: "/jobs",
  blog: "/blog",
  community: "/communities",
  startups: "/startups",
  sponsors: "/sponsors",
} as const;

const landingNavigation = [
  { label: "discover", links: ["home", "community", "events"] },
  { label: "read", links: ["magazines", "news", "blog"] },
  { label: "work", links: ["jobs", "roles", "startups", "sponsors"] },
] as const;

const additionalLandingLinks = {
  magazines: "/magazines",
  news: "/news",
} as const;
const footerLinks = { ...navigationLinks, ...additionalLandingLinks };

const socialIcons = {
  github: Github,
  discord: MessageCircle,
  x: X,
  linkedin: Linkedin,
};

function FooterColumn({
  id,
  label,
  children,
  className,
  linksClassName,
  collapsible = false,
}: {
  id: string;
  label: string;
  children: ReactNode;
  className?: string;
  linksClassName?: string;
  collapsible?: boolean;
}) {
  if (collapsible) {
    return (
      <>
        <details className="group/footer border-border min-w-0 border-t sm:hidden">
          <summary className="focus-visible:ring-ring flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-sm font-medium outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
            {label}
            <ChevronDown
              aria-hidden
              className="size-4 shrink-0 group-open/footer:rotate-180"
            />
          </summary>
          <nav
            aria-label={label}
            className={cn("flex flex-col pb-2", linksClassName)}
          >
            {children}
          </nav>
        </details>
        <div
          data-footer-desktop=""
          className="hidden min-w-0 space-y-3 sm:block"
        >
          <SectionLabel id={id} bordered={false}>
            {label}
          </SectionLabel>
          <nav
            aria-labelledby={id}
            className={cn("flex flex-col", linksClassName)}
          >
            {children}
          </nav>
        </div>
      </>
    );
  }

  return (
    <div className={cn("min-w-0 space-y-3", className)}>
      <SectionLabel id={id} bordered={false}>
        {label}
      </SectionLabel>
      <nav
        aria-labelledby={id}
        className={cn("flex flex-col gap-2", linksClassName)}
      >
        {children}
      </nav>
    </div>
  );
}

/**
 * The original site footer uses the dark token set: the `dark` class scopes the
 * dark tokens to the footer, so its muted text is the dark theme's
 * `--muted-foreground` (0.708) instead of the light theme's grey on ink
 * (4.2:1). On a light page it is an ink band (`--background`, 0.145,
 * about 7.6:1). On a dark page that would match the page itself, so it
 * steps up to the dark `--card` surface (0.205, about 6.9:1) with the
 * hairline top border — `dark:` only matches when the page is dark, since
 * it needs a `.dark` ancestor. Column labels are h2s (the level after the
 * page's h1), each naming its own `nav` landmark. The landing footer
 * uses the page canvas and adds the existing locale control.
 */
export function Footer({
  hub = false,
  disclosure,
  guides,
}: {
  hub?: boolean;
  disclosure?: ReactNode;
  guides?: ReactNode;
}) {
  const t = useTranslations("footer");
  const tNav = useTranslations("nav");
  const landing = useTranslations("redesign.landing");
  const landingConnect = hub && Boolean(guides);
  const linkClass = "hover:text-primary text-sm transition-colors";
  function navLink(label: keyof typeof footerLinks) {
    const href = footerLinks[label];
    return (
      <Link key={href} href={href} className={linkClass}>
        {tNav(label)}
      </Link>
    );
  }
  const socialLinks = SITE_SOCIAL_LINKS.map(({ href, label }) => (
    <a
      key={href}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={linkClass}
    >
      {t(label)}
    </a>
  ));
  const legalLinks = (
    <FooterColumn
      id="footer-legal"
      label={t("legal")}
      linksClassName={hub ? "gap-0 sm:gap-2 [&_a]:leading-snug" : undefined}
      collapsible={hub}
    >
      {SITE_LEGAL_LINKS.map(({ href, label }) => (
        <Link key={href} href={href} className={linkClass}>
          {t(label)}
        </Link>
      ))}
    </FooterColumn>
  );

  return (
    <footer
      className={cn(
        "bg-background text-foreground border-border border-t",
        hub
          ? "[&_a:hover]:text-foreground [&_a:focus-visible]:ring-ring [&_a]:rounded-sm [&_a]:underline-offset-4 max-lg:[&_a]:inline-flex max-lg:[&_a]:min-h-11 max-lg:[&_a]:items-center [&_a:focus-visible]:ring-2 [&_a:hover]:underline"
          : "dark dark:bg-card",
      )}
    >
      <div
        className={
          hub
            ? "landing-width py-12 sm:py-16"
            : "mx-auto max-w-6xl px-6 py-12 sm:px-12"
        }
      >
        <div
          className={cn(
            "flex flex-col justify-between gap-12 lg:flex-row",
            hub &&
              "gap-8 sm:gap-10 lg:grid lg:grid-cols-[minmax(12rem,1fr)_minmax(0,4fr)]",
            guides && "xl:grid-cols-[minmax(10rem,1fr)_minmax(0,6fr)]",
          )}
        >
          {/* Brand */}
          <div className="space-y-3">
            <AitLogo className={cn("h-6 w-auto", hub && "h-8")} />
            <p className="text-muted-foreground max-w-70 text-sm">
              {t("description")}
            </p>
            {hub && <LanguageSwitcher presentation="select" />}
          </div>

          <div
            className={cn(
              "flex flex-wrap gap-16",
              hub &&
                "grid grid-cols-1 gap-x-5 gap-y-0 sm:grid-cols-3 sm:gap-y-7 lg:grid-cols-[repeat(3,minmax(0,1fr))_minmax(10rem,1.2fr)_minmax(0,1fr)]",
              guides &&
                "lg:grid-cols-3 xl:grid-cols-[repeat(4,minmax(0,1fr))_minmax(0,1.15fr)_minmax(0,1.35fr)]",
            )}
          >
            {hub ? (
              landingNavigation.map(({ label, links }) => (
                <FooterColumn
                  key={label}
                  id={`footer-${label}`}
                  label={landing(`footer.${label}`)}
                  linksClassName="gap-0 sm:gap-2"
                  collapsible
                >
                  {links.map(navLink)}
                </FooterColumn>
              ))
            ) : (
              <FooterColumn id="footer-navigation" label={t("navigation")}>
                {(
                  Object.keys(
                    navigationLinks,
                  ) as (keyof typeof navigationLinks)[]
                ).map(navLink)}
              </FooterColumn>
            )}
            {hub && guides && (
              <FooterColumn
                id="footer-guides"
                label={landing("footer.guides")}
                linksClassName="gap-0 sm:gap-2"
                collapsible
              >
                {guides}
              </FooterColumn>
            )}
            {hub && legalLinks}
            <FooterColumn
              id="footer-connect"
              label={t("connect")}
              collapsible={landingConnect}
              className={
                hub && !landingConnect
                  ? "max-sm:border-border max-sm:border-t max-sm:pt-4"
                  : undefined
              }
              linksClassName={hub ? "gap-0 sm:gap-2" : undefined}
            >
              {hub && !landingConnect ? (
                <div className="flex flex-wrap items-center gap-1 max-sm:mt-1 sm:items-start sm:gap-2 lg:flex-col">
                  {SITE_SOCIAL_LINKS.map(({ href, label }) => {
                    const Icon = socialIcons[label];
                    return (
                      <a
                        key={href}
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex size-11 items-center justify-center gap-2 text-sm sm:size-auto sm:min-h-7 sm:justify-start"
                        aria-label={t(label)}
                      >
                        <Icon aria-hidden className="size-4 shrink-0" />
                        <span className="sr-only sm:not-sr-only">
                          {t(label)}
                        </span>
                      </a>
                    );
                  })}
                </div>
              ) : (
                socialLinks
              )}
              {hub && disclosure}
            </FooterColumn>
            {!hub && legalLinks}
          </div>
        </div>

        {/* Bottom Bar */}
        <div
          className={cn(
            "border-border flex flex-col justify-between gap-4 border-t pt-6 sm:flex-row",
            hub ? "mt-6 items-start sm:items-center" : "mt-12 items-center",
          )}
        >
          <p
            className={cn(
              "text-muted-foreground text-xs",
              !hub && "font-mono tracking-wider",
            )}
          >
            {t("copyright", { year: new Date().getFullYear() })}
          </p>
          <div
            className={cn(
              "text-muted-foreground flex text-xs",
              hub ? "items-center" : "font-mono tracking-wider",
            )}
          >
            {hub ? (
              <a
                href={SITE_STUDIO_LINK.href}
                target="_blank"
                rel="noopener noreferrer"
                className="font-sans"
              >
                {t("studio", { name: t(SITE_STUDIO_LINK.label) })}
              </a>
            ) : (
              <>
                <p>BUILT WITH &#9829; BY &#29;</p>
                <p> </p>
                <a
                  href={SITE_STUDIO_LINK.href}
                  className="hover:text-primary"
                  target="_blank"
                >
                  {" "}
                  {t(SITE_STUDIO_LINK.label).toUpperCase()}
                </a>
              </>
            )}
          </div>
        </div>
      </div>
    </footer>
  );
}
