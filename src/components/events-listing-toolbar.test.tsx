import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";

import fr from "../../messages/fr.json";
import { EventsListingToolbar } from "./events-listing-toolbar";

const flags = vi.hoisted(() => ({ redesigned: false }));

vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => flags.redesigned,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => "/fr/events",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    className,
  }: {
    href: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

describe("EventsListingToolbar", () => {
  it.each([false, true])(
    "server-renders French filter labels with redesign = %s",
    (redesigned) => {
      flags.redesigned = redesigned;
      const html = renderToString(
        <NextIntlClientProvider locale="fr" messages={fr}>
          <EventsListingToolbar
            upcomingHref="/fr/events"
            pastHref="/fr/events?past=1"
            gridHref="/fr/events"
            mapHref="/fr/events?view=map"
            isPast={false}
            isMapView={false}
            visitorCountryCode="US"
            visitorCountryName="United States"
          />
        </NextIntlClientProvider>,
      );

      expect(html).toContain(redesigned ? "À venir" : "À VENIR");
      expect(html).toContain(redesigned ? "Passés" : "PASSÉS");
      expect(html).toContain(
        redesigned ? "Détecté · États-Unis (US)" : "DÉTECTÉ · ÉTATS-UNIS (US)",
      );
      expect(html).toContain(
        redesigned
          ? "Afficher uniquement États-Unis"
          : "AFFICHER UNIQUEMENT ÉTATS-UNIS",
      );
      expect(html).toContain("Tout type");
      expect(html).toContain("Toute thématique");
      expect(html).toContain("Tout format");
      expect(html).toContain("Toute pertinence AIT");
      expect(html).toContain("Tri : date");
      expect(html).toContain("UTILISER MA POSITION");
      expect(html).toContain(redesigned ? "Agenda" : "GRILLE");
      expect(html).toContain(redesigned ? "Carte" : "CARTE");
      expect(html).not.toContain("UPCOMING");
      expect(html).not.toContain("USE MY LOCATION");
    },
  );
});
