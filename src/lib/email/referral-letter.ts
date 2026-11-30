import { escapeHtml, type EmailBrand } from "./layout";
import { referralMailCopy, type ReferralLocale } from "@/lib/referral-invites";

export function referralLetter({
  senderName,
  brand,
  locale,
  phase,
  inviteUrl,
  unsubscribeUrl,
}: {
  senderName: string;
  brand: EmailBrand;
  locale: ReferralLocale;
  phase: "invite" | "reminder";
  inviteUrl: string;
  unsubscribeUrl: string;
}) {
  const t = referralMailCopy[locale];
  const subject = (phase === "reminder" ? t.reminder : t.subject)(
    senderName,
    brand.name,
  ).replace(/[\r\n]+/g, " ");
  const reminder = phase === "reminder";
  const title = reminder ? t.reminderHeading : t.heading;
  const byline = t.byline(senderName);
  const description = brand.description?.trim();
  const lead =
    description && description.length <= 280 && !reminder
      ? description
      : t.lead(brand.name);
  const note = reminder ? t.reminderBody : t.personal;
  const action = t.join(brand.name);
  const footer = t.footer(senderName);
  return {
    subject,
    layout: {
      brand,
      lang: locale,
      title,
      titleEmphasis: reminder ? t.reminderEmphasis : t.emphasis,
      byline,
      showBanner: true,
      preheader: byline,
      body: `<p class="mail-lead" style="margin:0 0 14px;font:normal 24px/1.38 Georgia,'Times New Roman',serif;">${escapeHtml(lead)}</p><p>${escapeHtml(note)}</p>`,
      action: { label: action, url: inviteUrl },
      signature: { closing: t.closing, name: senderName },
      footer: `${escapeHtml(footer)}<br><a href="${escapeHtml(unsubscribeUrl)}" style="color:inherit">${escapeHtml(t.unsubscribe)}</a>`,
    },
    text: [
      brand.name,
      byline,
      title,
      lead,
      note,
      `${t.closing}\n${senderName}`,
      `${action}: ${inviteUrl}`,
      footer,
      `${t.unsubscribe}: ${unsubscribeUrl}`,
    ].join("\n\n"),
  };
}
