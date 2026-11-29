"use client";

import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { useTranslations } from "next-intl";
import { PageMain } from "@/components/page-main";
import { useSiteShell } from "@/components/shells/site-shell-context";
import { cn } from "@/lib/utils";
import styles from "./hub-extras-frame.module.css";

export function useHubExtras() {
  return useSiteShell() === "hub";
}

type FrameProps = ComponentPropsWithoutRef<"div"> & {
  as?: "div" | "page" | "article";
  width?: "standard" | "reading" | "data" | "inset";
};

/** The Hub shell supplies navigation and the main landmark. */
export function HubExtrasFrame({
  as = "div",
  width = "standard",
  className,
  ...props
}: FrameProps) {
  const enabled = useHubExtras();
  const Tag = as === "page" ? PageMain : as;

  return (
    <Tag
      {...props}
      className={enabled ? cn(className, styles.frame) : className}
      data-hub-extras={enabled ? width : undefined}
    />
  );
}

/** Shares the title and action layout without owning the page's controls. */
export function HubExtrasHeading({
  title,
  description,
  actions,
  legacy = null,
  level = 1,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  legacy?: ReactNode;
  level?: 1 | 2;
}) {
  const enabled = useHubExtras();
  if (!enabled) return legacy;

  const Heading = level === 2 ? "h2" : "h1";
  return (
    <header className={styles.heading} data-hub-extras-heading="">
      <div className="min-w-0">
        <Heading className={styles.title}>{title}</Heading>
        {description ? <div className={styles.lead}>{description}</div> : null}
      </div>
      {actions ? <div className={styles.actions}>{actions}</div> : null}
    </header>
  );
}

/** The short listing policy and its full methodology stay together. */
export function HubExtrasVerification({
  kind,
  children,
}: {
  kind: "jobs" | "startups" | "insights";
  children: ReactNode;
}) {
  const t = useTranslations("redesign.hubExtras.verification");
  return (
    <details className="mt-1" data-hub-reading-measure="">
      <summary className="focus-visible:ring-ring cursor-pointer rounded-sm underline-offset-4 hover:underline focus-visible:ring-2">
        {t("label")}
      </summary>
      <div className="border-border mt-2 space-y-2 border-l pl-3">
        <p>{t(kind)}</p>
        <p>{children}</p>
      </div>
    </details>
  );
}
