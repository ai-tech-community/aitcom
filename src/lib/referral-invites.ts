import { z } from "zod";

export const REFERRAL_BATCH_LIMIT = 10;
export const REFERRAL_DAILY_LIMIT = 50;
export const REFERRAL_RETENTION_DAYS = 14;
export const REFERRAL_REMINDER_DAYS = 4;
export const referralLocales = ["en", "nl", "fr"] as const;
export type ReferralLocale = (typeof referralLocales)[number];
export const referralSenderFallback: Record<ReferralLocale, string> = {
  en: "A community member",
  nl: "Een communitylid",
  fr: "Un membre de la communauté",
};

export function parseReferralEmails(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[\s,;]+/)
        .map((email) => email.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}
export function validReferralEmail(email: string): boolean {
  return email.length <= 255 && z.email().safeParse(email).success;
}
export const referralBatchInput = z.object({
  slug: z.string().min(1).default("ait"),
  requestId: z.uuid(),
  emails: z
    .array(z.string().trim().toLowerCase().pipe(z.email().max(255)))
    .min(1)
    .max(REFERRAL_BATCH_LIMIT),
  locale: z.enum(referralLocales).default("en"),
});

export const referralMailCopy = {
  en: {
    subject: (name: string, community: string) =>
      `${name} invited you to ${community}`,
    reminder: (name: string, community: string) =>
      `Your invitation from ${name} to ${community}`,
    heading: "Come join us.",
    emphasis: "join us.",
    reminderHeading: "Your invitation is still open.",
    reminderEmphasis: "still open.",
    byline: (name: string) => `An invitation from ${name}`,
    lead: (community: string) => `I’d love to see you at ${community}.`,
    personal: "Come say hello, ask a question, or just take a look around.",
    join: (community: string) => `Join ${community}`,
    closing: "See you there,",
    footer: (name: string) =>
      `You received this invitation because ${name} entered your email address.`,
    unsubscribe: "Stop receiving invitations",
    reminderBody:
      "If you’d like to come along, your invitation is below. This is the only reminder we’ll send.",
  },
  nl: {
    subject: (name: string, community: string) =>
      `${name} heeft je uitgenodigd voor ${community}`,
    reminder: (name: string, community: string) =>
      `Je uitnodiging van ${name} voor ${community}`,
    heading: "Schuif bij ons aan.",
    emphasis: "bij ons aan.",
    reminderHeading: "Je uitnodiging staat nog open.",
    reminderEmphasis: "nog open.",
    byline: (name: string) => `Een uitnodiging van ${name}`,
    lead: (community: string) =>
      `Ik zou het leuk vinden je bij ${community} te zien.`,
    personal: "Kom kennismaken, stel een vraag of kijk gewoon even rond.",
    join: (community: string) => `Word lid van ${community}`,
    closing: "Tot snel,",
    footer: (name: string) =>
      `Je ontvangt deze uitnodiging omdat ${name} je e-mailadres heeft ingevuld.`,
    unsubscribe: "Geen uitnodigingen meer ontvangen",
    reminderBody:
      "Wil je erbij zijn? Hieronder vind je je uitnodiging. Dit is de enige herinnering die we sturen.",
  },
  fr: {
    subject: (name: string, community: string) =>
      `${name} vous invite à rejoindre ${community}`,
    reminder: (name: string, community: string) =>
      `Votre invitation de ${name} à rejoindre ${community}`,
    heading: "Il y a une place pour vous.",
    emphasis: "pour vous.",
    reminderHeading: "Votre invitation vous attend.",
    reminderEmphasis: "vous attend.",
    byline: (name: string) => `De la part de ${name}`,
    lead: (community: string) =>
      `J’aimerais vous retrouver au sein de ${community}.`,
    personal:
      "Venez faire connaissance, poser une question ou simplement découvrir la communauté.",
    join: (community: string) => `Rejoindre ${community}`,
    closing: "À bientôt,",
    footer: (name: string) =>
      `Vous recevez cette invitation car ${name} a renseigné votre adresse e-mail.`,
    unsubscribe: "Ne plus recevoir d’invitations",
    reminderBody:
      "Si vous souhaitez nous rejoindre, votre invitation se trouve ci-dessous. Vous ne recevrez pas d’autre rappel.",
  },
};

/** Ref and campaign values are attribution, never authorization. */
export function referralInvitePath(
  locale: string,
  code: string,
  deliveryId?: string,
  reminder = false,
): string {
  const query = new URLSearchParams({
    ref: code,
    utm_source: "member",
    utm_medium: "email",
    utm_campaign: reminder ? "friend-invite-reminder" : "friend-invite",
  });
  if (deliveryId) query.set("delivery", deliveryId);
  return `/${locale}/invite/${encodeURIComponent(code)}?${query}`;
}

export function inviteAttributionSearch(
  query: Record<string, string | string[] | undefined>,
): string {
  const params = new URLSearchParams();
  for (const key of [
    "delivery",
    "ref",
    "utm_source",
    "utm_medium",
    "utm_campaign",
  ]) {
    const value = query[key];
    if (typeof value === "string" && value.length <= 255)
      params.set(key, value);
  }
  return params.size ? `?${params}` : "";
}
