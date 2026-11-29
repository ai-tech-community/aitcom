import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  accountKeyboardNavItems,
  keyboardNavItems,
} from "@/components/site-nav";

export function LandingShortcuts({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations();
  const searchKeys = "redesign.notificationsSearch.search";
  const shortcuts = [
    {
      label: t(`${searchKeys}.title`),
      shortcut: `${t(`${searchKeys}.shortcut`)} / ${t(`${searchKeys}.shortcutMac`)}`,
    },
    ...keyboardNavItems().map(({ key, shortcut }) => ({
      label: t(`nav.${key}`),
      shortcut,
    })),
    ...accountKeyboardNavItems(signedIn).map(({ label, shortcut }) => ({
      label: t(label),
      shortcut,
    })),
  ];

  return (
    <details className="group border-border border-t">
      <summary className="focus-visible:ring-ring flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 rounded-sm text-sm font-medium outline-none focus-visible:ring-2 [&::-webkit-details-marker]:hidden">
        {t("redesign.landing.shortcuts.title")}
        <ChevronDown
          aria-hidden
          className="size-4 shrink-0 group-open:rotate-180"
        />
      </summary>
      <p className="text-muted-foreground text-sm">
        {t("redesign.landing.shortcuts.intro")}
      </p>
      <dl className="grid gap-x-8 gap-y-2 py-5 sm:grid-cols-2 lg:grid-cols-3">
        {shortcuts.map(({ label, shortcut }) => (
          <div
            key={shortcut}
            className="border-border flex items-baseline justify-between gap-3 border-b pb-2"
          >
            <dt className="text-sm">{label}</dt>
            <dd>
              <kbd className="bg-secondary rounded px-1.5 py-0.5 font-mono text-xs">
                {shortcut}
              </kbd>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
