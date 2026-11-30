import {
  escapeHtml,
  renderEmailLayout,
  type EmailBrand,
} from "@/lib/email/layout";

import type { HubMailLocale } from "./hub-dm-mail-copy";

/** What a mention email says: who, where, and the way back in. */
export type PostMentionMail = {
  authorName: string;
  brand?: EmailBrand;
  communityName: string;
  /** A video post opens on its reel; a text post on the community feed. */
  isVideo: boolean;
};

/** A member-chosen name on one line (a subject line must not break). */
function oneLine(text: string): string {
  return text.replace(/[\r\n\t]+/g, " ").trim();
}

export function postMentionMailCopy(
  locale: HubMailLocale,
  mail: PostMentionMail,
) {
  const authorName = oneLine(mail.authorName);
  const communityName = oneLine(mail.communityName);
  if (locale === "fr") {
    return {
      subject: `${authorName} vous a mentionné dans ${communityName}`,
      body: `${authorName} vous a mentionné dans ${mail.isVideo ? "une vidéo" : "une publication"} dans ${communityName}.`,
      cta: mail.isVideo ? "Voir la vidéo" : "Ouvrir le fil",
      manage: "Gérer les notifications",
    };
  }
  if (locale === "nl") {
    return {
      subject: `${authorName} noemde je in ${communityName}`,
      body: `${authorName} noemde je in ${mail.isVideo ? "een video" : "een bericht"} in ${communityName}.`,
      // Text posts have no page of their own yet: the link opens the feed.
      cta: mail.isVideo ? "Bekijk de video" : "Open de feed",
      manage: "Meldingen beheren",
    };
  }
  return {
    subject: `${authorName} mentioned you in ${communityName}`,
    body: `${authorName} mentioned you in ${mail.isVideo ? "a video" : "a post"} in ${communityName}.`,
    cta: mail.isVideo ? "Watch the video" : "Open the feed",
    manage: "Manage notifications",
  };
}

/** Link-only ping. Post content never travels in the notification. */
export function renderPostMentionHtml(
  locale: HubMailLocale,
  mail: PostMentionMail,
  urls: { post: string; manage: string },
): string {
  const copy = postMentionMailCopy(locale, mail);
  return renderEmailLayout({
    brand: mail.brand ?? { name: oneLine(mail.communityName) },
    lang: locale,
    body: `<p>${escapeHtml(copy.body)}</p>`,
    action: { label: copy.cta, url: urls.post },
    footer: `<a href="${escapeHtml(urls.manage)}">${escapeHtml(copy.manage)}</a>`,
  });
}

/** The same email as plain text, for mail apps that show no HTML. */
export function renderPostMentionText(
  locale: HubMailLocale,
  mail: PostMentionMail,
  urls: { post: string; manage: string },
): string {
  const copy = postMentionMailCopy(locale, mail);
  return [
    copy.body,
    "",
    `${copy.cta}: ${urls.post}`,
    "",
    "—",
    `${oneLine(mail.communityName)} · ${copy.manage}: ${urls.manage}`,
  ].join("\n");
}
