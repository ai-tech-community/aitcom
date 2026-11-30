import { renderEmailLayout } from "@/lib/email/layout";
import { resolveLocale, type AppLocale } from "@/i18n/messages";
import { routing } from "@/i18n/routing";

export type HubMailLocale = AppLocale;

export function hubDmMailCopy(locale: HubMailLocale) {
  if (locale === "fr") {
    return {
      subject: "Vous avez un message dans la communauté",
      body: "Vous avez un message dans la communauté.",
      cta: "Lire votre message",
    };
  }
  if (locale === "nl") {
    return {
      subject: "Je hebt een bericht in de community",
      body: "Je hebt een bericht in de community.",
      cta: "Lees je bericht",
    };
  }
  return {
    subject: "You have a message in the community",
    body: "You have a message in the community.",
    cta: "Read your message",
  };
}

/** Link-only ping. Never interpolates DM / invite / forum body. */
export function renderHubDmPingHtml(
  locale: HubMailLocale,
  hubUrl: string,
): string {
  const copy = hubDmMailCopy(locale);
  return renderEmailLayout({
    lang: locale,
    title: copy.subject,
    body: "",
    action: { label: copy.cta, url: hubUrl },
  });
}

export function isHubMailLocale(
  value: string | null | undefined,
): value is HubMailLocale {
  return routing.locales.some((locale) => locale === value);
}

export function localeFromCookieHeader(
  cookie: string | null | undefined,
): HubMailLocale {
  const value = /(?:^|;\s*)NEXT_LOCALE=([^;]*)/.exec(cookie ?? "")?.[1];
  return resolveLocale(value);
}
