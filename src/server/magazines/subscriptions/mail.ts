import { createTranslator } from "next-intl";

import { loadMessages, type AppLocale } from "@/i18n/messages";
import { gatedMailRecipient } from "@/lib/email/recipient-gate";
import {
  issuePath,
  MAGAZINE_SUBSCRIPTION_CONFIRM_PATH,
} from "@/lib/magazines/paths";
import { CANONICAL_PRODUCTION_ORIGIN } from "@/server/better-auth/base-url";
import { sendGatedEmail } from "@/server/email";
import {
  renderEmailLayout,
  escapeHtml,
  type EmailBrand,
} from "@/lib/email/layout";

export type MagazineMail = {
  subject: string;
  html: string;
  text: string;
  brand?: EmailBrand;
};
export type OutgoingMagazineMail = MagazineMail & {
  headers?: Record<string, string>;
};
export type MagazineMailer = {
  send(to: string, mail: OutgoingMagazineMail): Promise<boolean>;
  recipient(to: string): string | null;
  sleep?: (ms: number) => Promise<void>;
};

export function defaultMagazineMailer(): MagazineMailer {
  const env = {
    VERCEL_ENV: process.env.VERCEL_ENV,
    NODE_ENV: process.env.NODE_ENV,
  };
  const recipient = (to: string) => gatedMailRecipient(to, env);
  return {
    recipient,
    send: (to, mail) =>
      sendGatedEmail(to, mail, env, {
        refusedMessage: "Magazine email refused",
        rejectedMessage: "Resend rejected the magazine email",
        logPrefix: "magazines",
        retryOnRateLimit: true,
        onRejected: "refuse",
        recipient,
      }),
  };
}

/** Keep the HTML and plain-text edition in the subscriber’s language. */
export function renderMagazineMail(parts: {
  brand?: EmailBrand;
  locale?: AppLocale;
  subject: string;
  heading: string;
  publication?: string;
  paragraphs: readonly string[];
  action: { label: string; href: string };
  footer: readonly string[];
  unsubscribe?: { label: string; href: string };
}): MagazineMail {
  const footer = parts.footer.map((p) => `<p>${escapeHtml(p)}</p>`);
  if (parts.unsubscribe) {
    footer.push(
      `<a href="${escapeHtml(parts.unsubscribe.href)}">${escapeHtml(parts.unsubscribe.label)}</a>`,
    );
  }
  const html = renderEmailLayout({
    brand: parts.brand,
    lang: parts.locale,
    title: parts.heading,
    byline: parts.publication,
    showBanner: Boolean(parts.publication),
    body: parts.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join(""),
    action: { label: parts.action.label, url: parts.action.href },
    footer: footer.join(""),
  });
  const text = [
    parts.brand?.name,
    parts.heading,
    ...parts.paragraphs,
    `${parts.action.label}: ${parts.action.href}`,
    ...parts.footer,
    ...(parts.unsubscribe
      ? [`${parts.unsubscribe.label}: ${parts.unsubscribe.href}`]
      : []),
  ]
    .filter(Boolean)
    .join("\n\n");
  return { subject: parts.subject, html, text, brand: parts.brand };
}

export function magazineConfirmUrl(locale: AppLocale, token: string): string {
  return `${CANONICAL_PRODUCTION_ORIGIN}/${locale}${MAGAZINE_SUBSCRIPTION_CONFIRM_PATH}?t=${encodeURIComponent(token)}`;
}

export async function confirmationMail(input: {
  locale: AppLocale;
  magazineName: string;
  brand?: EmailBrand;
  confirmUrl: string;
}): Promise<MagazineMail> {
  const t = createTranslator({
    locale: input.locale,
    messages: await loadMessages(input.locale),
    namespace: "magazineMail",
  });
  const values = { magazine: input.magazineName };
  return renderMagazineMail({
    brand: input.brand ?? { name: input.magazineName },
    locale: input.locale,
    subject: t("confirm.subject", values),
    heading: t("confirm.heading", values),
    paragraphs: [t("confirm.body", values)],
    action: { label: t("confirm.action"), href: input.confirmUrl },
    footer: [t("confirm.expires"), t("confirm.ignore")],
  });
}

export function absoluteIssueUrl(
  locale: AppLocale,
  magazine: { slug: string },
  issue: { slug: string },
): string {
  return `${CANONICAL_PRODUCTION_ORIGIN}/${locale}${issuePath(magazine, issue)}`;
}

export function magazineUnsubscribeUrl(
  locale: AppLocale,
  token: string,
): string {
  return `${CANONICAL_PRODUCTION_ORIGIN}/${locale}/unsubscribe?t=${encodeURIComponent(token)}`;
}

export async function issueMail(input: {
  locale: AppLocale;
  magazineName: string;
  brand?: EmailBrand;
  communityName: string;
  issue: { number: number; title: string };
  issueUrl: string;
  unsubscribeUrl: string;
}): Promise<MagazineMail> {
  const t = createTranslator({
    locale: input.locale,
    messages: await loadMessages(input.locale),
    namespace: "magazineMail",
  });
  const values = {
    magazine: input.magazineName,
    community: input.communityName,
    number: input.issue.number,
    title: input.issue.title,
  };
  return renderMagazineMail({
    brand: input.brand ?? { name: input.communityName },
    locale: input.locale,
    subject: t("issue.subject", values),
    heading: input.issue.title,
    publication: input.magazineName,
    paragraphs: [t("issue.lead", values)],
    action: { label: t("issue.action"), href: input.issueUrl },
    footer: [t("issue.why", values)],
    unsubscribe: { label: t("issue.unsubscribe"), href: input.unsubscribeUrl },
  });
}
