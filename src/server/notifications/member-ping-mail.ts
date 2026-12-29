import {
  escapeHtml,
  renderEmailLayout,
  type EmailBrand,
} from "@/lib/email/layout";

import type { HubMailLocale } from "./hub-dm-mail-copy";

/**
 * A ping: a short email saying that something happened to a member in a
 * community, with a link back in and the switch to turn it off. What was
 * written never travels in it. Each kind (a mention, a comment) brings its
 * own words; how they are laid out lives here.
 */
export type MemberPingCopy = {
  subject: string;
  body: string;
  cta: string;
  manage: string;
};

export type MemberPingUrls = { post: string; manage: string };

type PingFrom = { communityName: string; brand?: EmailBrand };

/** A member-chosen name on one line (a subject line must not break). */
export function oneLine(text: string): string {
  return text.replace(/[\r\n\t]+/g, " ").trim();
}

export function renderMemberPingHtml(
  locale: HubMailLocale,
  copy: MemberPingCopy,
  from: PingFrom,
  urls: MemberPingUrls,
): string {
  return renderEmailLayout({
    brand: from.brand ?? { name: oneLine(from.communityName) },
    lang: locale,
    body: `<p>${escapeHtml(copy.body)}</p>`,
    action: { label: copy.cta, url: urls.post },
    footer: `<a href="${escapeHtml(urls.manage)}">${escapeHtml(copy.manage)}</a>`,
  });
}

/** The same email as plain text, for mail apps that show no HTML. */
export function renderMemberPingText(
  copy: MemberPingCopy,
  from: PingFrom,
  urls: MemberPingUrls,
): string {
  return [
    copy.body,
    "",
    `${copy.cta}: ${urls.post}`,
    "",
    "—",
    `${oneLine(from.communityName)} · ${copy.manage}: ${urls.manage}`,
  ].join("\n");
}
