import type { EmailBrand } from "@/lib/email/layout";

import type { HubMailLocale } from "./hub-dm-mail-copy";
import {
  oneLine,
  renderMemberPingHtml,
  renderMemberPingText,
  type MemberPingCopy,
  type MemberPingUrls,
} from "./member-ping-mail";

/** What a mention email says: who, where, and the way back in. */
export type PostMentionMail = {
  authorName: string;
  brand?: EmailBrand;
  communityName: string;
  /** A video post opens on its reel; a text post on the community feed. */
  isVideo: boolean;
};

export function postMentionMailCopy(
  locale: HubMailLocale,
  mail: PostMentionMail,
): MemberPingCopy {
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
  urls: MemberPingUrls,
): string {
  const copy = postMentionMailCopy(locale, mail);
  return renderMemberPingHtml(locale, copy, mail, urls);
}

/** The same email as plain text, for mail apps that show no HTML. */
export function renderPostMentionText(
  locale: HubMailLocale,
  mail: PostMentionMail,
  urls: MemberPingUrls,
): string {
  return renderMemberPingText(postMentionMailCopy(locale, mail), mail, urls);
}
