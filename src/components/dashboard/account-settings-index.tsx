"use client";

import { ArrowDown } from "lucide-react";
import { useTranslations } from "next-intl";

import { SectionLabel } from "@/components/ui/section-label";
import { NOTIFICATION_SETTINGS_ANCHOR } from "@/lib/dashboard-routes";

const sections = {
  profile: "profile",
  answers: "onboarding-answers",
  notifications: NOTIFICATION_SETTINGS_ANCHOR,
  identities: "linked-identities",
  checklist: "getting-started-checklist",
  deletion: "delete-account",
} as const;

export function AccountSettingsIndex() {
  const t = useTranslations("redesign.adminSettings.account");

  return (
    <nav aria-label={t("jump")}>
      <SectionLabel>{t("jump")}</SectionLabel>
      <ul className="grid gap-x-4 pt-1 sm:grid-cols-2">
        {Object.entries(sections).map(([label, id]) => (
          <li key={id} className="border-border border-b">
            <a
              href={`#${id}`}
              className="text-foreground hover:bg-secondary focus-visible:outline-ring flex min-h-11 items-center justify-between gap-2 px-2 py-1 text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2"
            >
              {t(label as keyof typeof sections)}
              <ArrowDown
                aria-hidden
                className="text-muted-foreground size-4 shrink-0"
              />
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
