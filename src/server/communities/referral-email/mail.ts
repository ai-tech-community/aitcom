import { Resend } from "resend";
import {
  emailFrom,
  renderEmailLayout,
  type EmailBrand,
} from "@/lib/email/layout";
import { referralLetter } from "@/lib/email/referral-letter";
import {
  referralInvitePath,
  type ReferralLocale,
} from "@/lib/referral-invites";
import { CANONICAL_PRODUCTION_ORIGIN } from "@/server/better-auth/base-url";
import { referralOptOutToken } from "./tokens";
import {
  referralSecret,
  referralPhaseEnabled,
  referralEmailEnv,
  type ReferralEmailEnv,
} from "./config";

export type ReferralMessage = {
  id: string;
  recipientEmail: string;
  recipientHash: string;
  senderName: string;
  communityName: string;
  brand?: EmailBrand;
  inviteCode: string;
  locale: ReferralLocale;
  phase: "invite" | "reminder";
};
export function renderReferralEmail(message: ReferralMessage, secret: string) {
  const invite = `${CANONICAL_PRODUCTION_ORIGIN}${referralInvitePath(message.locale, message.inviteCode, message.id, message.phase === "reminder")}`;
  const token = referralOptOutToken(message.recipientHash, secret);
  const unsubscribe = `${CANONICAL_PRODUCTION_ORIGIN}/${message.locale}/invitations/unsubscribe?t=${encodeURIComponent(token)}`;
  const oneClick = `${CANONICAL_PRODUCTION_ORIGIN}/api/referral-invites/unsubscribe?t=${encodeURIComponent(token)}`;
  const { subject, text, layout } = referralLetter({
    ...message,
    brand: message.brand ?? { name: message.communityName },
    inviteUrl: invite,
    unsubscribeUrl: unsubscribe,
  });
  return {
    subject,
    text,
    html: renderEmailLayout(layout),
    headers: {
      "List-Unsubscribe": `<${oneClick}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

export async function sendReferralEmail(
  message: ReferralMessage,
  env: ReferralEmailEnv = referralEmailEnv(),
): Promise<string | null> {
  if (!referralPhaseEnabled(message.phase, env)) return null;
  const content = renderReferralEmail(message, referralSecret(env));
  const { data, error } = await new Resend(env.RESEND_API_KEY).emails.send(
    {
      from: emailFrom(message.brand ?? { name: message.communityName }),
      to: message.recipientEmail,
      ...content,
    },
    { idempotencyKey: `referral/${message.id}/${message.phase}` },
  );
  if (error || !data?.id) throw new Error("Referral email was not accepted");
  return data.id;
}
