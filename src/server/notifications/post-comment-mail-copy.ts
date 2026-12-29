import type { EmailBrand } from "@/lib/email/layout";

import type { HubMailLocale } from "./hub-dm-mail-copy";
import { oneLine, type MemberPingCopy } from "./member-ping-mail";

/** What a comment email says: who commented, where, and the way back in. */
export type PostCommentMail = {
  commenterName: string;
  brand?: EmailBrand;
  communityName: string;
  /** A video post opens on its reel; a text post on the community feed. */
  isVideo: boolean;
};

export function postCommentMailCopy(
  locale: HubMailLocale,
  mail: PostCommentMail,
): MemberPingCopy {
  const name = oneLine(mail.commenterName);
  const community = oneLine(mail.communityName);
  if (locale === "fr") {
    const what = mail.isVideo ? "votre vidéo" : "votre publication";
    return {
      subject: `${name} a commenté ${what} dans ${community}`,
      body: `${name} a commenté ${what} dans ${community}.`,
      cta: "Lire et répondre",
      manage: "Gérer les notifications",
    };
  }
  if (locale === "nl") {
    const what = mail.isVideo ? "je video" : "je bericht";
    return {
      subject: `${name} reageerde op ${what} in ${community}`,
      body: `${name} reageerde op ${what} in ${community}.`,
      cta: "Lees en reageer",
      manage: "Meldingen beheren",
    };
  }
  const what = mail.isVideo ? "your video" : "your post";
  return {
    subject: `${name} commented on ${what} in ${community}`,
    body: `${name} commented on ${what} in ${community}.`,
    cta: "Read and reply",
    manage: "Manage notifications",
  };
}
