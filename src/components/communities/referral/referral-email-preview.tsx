import {
  emailFrom,
  EMAIL_LAYOUT_STYLES,
  renderEmailLayoutContent,
  type EmailBrand,
} from "@/lib/email/layout";
import { referralLetter } from "@/lib/email/referral-letter";
import type { ReferralLocale } from "@/lib/referral-invites";

/** Read-only preview uses the same markup as delivery, with no live invite token. */
export function ReferralEmailPreview({
  senderName,
  brand,
  locale,
  previewLabel,
}: {
  senderName: string;
  brand: EmailBrand;
  locale: ReferralLocale;
  previewLabel: string;
}) {
  const { subject, layout } = referralLetter({
    senderName,
    brand,
    locale,
    phase: "invite",
    inviteUrl: "https://example.invalid/invite",
    unsubscribeUrl: "https://example.invalid/unsubscribe",
  });
  // Nest the letter title in the page outline and leave its actions readable
  // without turning the example links into keyboard stops.
  const markup = renderEmailLayoutContent(layout)
    .replace(/(<a )href="[^"]*"/g, "$1")
    .replace(/<(\/?)h1\b/g, "<$1h3");
  return (
    <article
      aria-label={previewLabel}
      lang={locale}
      className="bg-card overflow-hidden rounded-lg border text-left"
    >
      <div className="border-b px-5 py-4">
        <p className="text-muted-foreground text-xs">{emailFrom(brand)}</p>
        <p className="mt-2 text-sm font-medium">{subject}</p>
      </div>
      <div
        style={{
          containerType: "inline-size",
          containerName: "community-mail-preview",
        }}
      >
        <style>{EMAIL_LAYOUT_STYLES}</style>
        <div dangerouslySetInnerHTML={{ __html: markup }} />
      </div>
    </article>
  );
}
