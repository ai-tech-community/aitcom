/* eslint-disable @typescript-eslint/prefer-nullish-coalescing */

import {
  EMAIL_SENDER,
  emailFrom,
  escapeHtml,
  renderEmailLayout,
  type EmailBrand,
} from "@/lib/email/layout";
import { Resend } from "resend";
import { env } from "@/env";
import {
  renderEmailFromTemplate,
  REGISTRATION_CONFIRMATION_TEMPLATE_KEY,
} from "@/server/email-template";
import { NOTIFICATION_SETTINGS_HREF } from "@/lib/dashboard-routes";
import { STAFF_INVITE_TTL_DAYS } from "@/server/hackathon/staff-invite";
import {
  hubDmMailCopy,
  renderHubDmPingHtml,
  type HubMailLocale,
} from "@/server/notifications/hub-dm-mail-copy";
import {
  postMentionMailCopy,
  renderPostMentionHtml,
  renderPostMentionText,
  type PostMentionMail,
} from "@/server/notifications/post-mention-mail-copy";
import {
  renderMemberPingHtml,
  renderMemberPingText,
  type MemberPingUrls,
} from "@/server/notifications/member-ping-mail";
import {
  postCommentMailCopy,
  type PostCommentMail,
} from "@/server/notifications/post-comment-mail-copy";
import {
  gatedMailRecipient,
  MAIL_TEST_RECIPIENT,
  type MailEnv,
} from "@/lib/email/recipient-gate";
import { type StorylineAnnounceEnv } from "@/lib/news/storyline-announce";
import {
  renderStorylineDraftReviewEmail,
  type StorylineMailEnv,
} from "@/lib/news/storyline-draft-review";

let resendInstance: Resend | null = null;

export function getResend(): Resend | null {
  if (!env.RESEND_API_KEY) return null;
  if (!resendInstance) {
    resendInstance = new Resend(env.RESEND_API_KEY);
  }
  return resendInstance;
}

/** Who our mail comes from; also the organizer on calendar invites. */
export { EMAIL_SENDER };

const FROM_EMAIL = emailFrom();

/** An iCalendar file attached to an event email so the mail client offers it as an invite. */
export interface EmailCalendarInvite {
  filename: string;
  content: string;
  contentType: string;
}

function calendarAttachments(invite: EmailCalendarInvite | undefined) {
  return invite
    ? [
        {
          filename: invite.filename,
          content: Buffer.from(invite.content, "utf-8"),
          contentType: invite.contentType,
        },
      ]
    : undefined;
}

export interface EventEmailData {
  brand?: EmailBrand;
  eventTitle: string;
  eventDate: string;
  /** Timezone-qualified time, e.g. "18:00–21:00 CEST (Europe/Amsterdam)". */
  eventTime?: string | null;
  eventLocation: string;
  eventSlug: string;
}

function eventUrl(slug: string) {
  return `https://www.aitcommunity.org/en/events/${encodeURIComponent(slug)}`;
}

function greeting(name: string) {
  return `<p>Hi ${escapeHtml(name)},</p>`;
}

function eventDetails(event: EventEmailData): string {
  const rows = [
    ["Date", event.eventDate],
    ["Time", event.eventTime],
    ["Location", event.eventLocation],
  ];
  return `<table style="border-collapse:collapse;font-size:15px;line-height:1.5;">
    ${rows.map(([label, value]) => (value ? `<tr><th scope="row" align="left" valign="top" style="padding:3px 16px 3px 0;font-weight:normal;color:#57534b;">${label}</th><td>${escapeHtml(value)}</td></tr>` : "")).join("")}
  </table>`;
}

/**
 * Send registration confirmation email.
 *
 * Renders the Payload-managed "event-registration-confirmation" template when
 * one exists (editable in the admin; see EmailTemplates collection for the
 * available variables) and falls back to the hardcoded email below when the
 * template is missing, disabled, or fails to load — sending is never blocked
 * by template content.
 */
export async function sendRegistrationConfirmation(
  to: string,
  userName: string,
  event: EventEmailData,
  calendarInvite?: EmailCalendarInvite,
  idempotencyKey?: string,
) {
  const resend = getResend();
  if (!resend) return;

  const url = eventUrl(event.eventSlug);
  const rendered = await renderEmailFromTemplate(
    REGISTRATION_CONFIRMATION_TEMPLATE_KEY,
    {
      name: userName,
      eventTitle: event.eventTitle,
      eventDate: event.eventDate,
      eventTime: event.eventTime,
      eventLocation: event.eventLocation,
      eventSlug: event.eventSlug,
      eventUrl: url,
    },
  );

  const result = await resend.emails.send(
    {
      from: emailFrom(event.brand),
      to,
      attachments: calendarAttachments(calendarInvite),
      subject:
        rendered?.subject ?? `Registration confirmed: ${event.eventTitle}`,
      html: renderEmailLayout({
        brand: event.brand,
        title: rendered ? undefined : "You're on the list",
        body:
          rendered?.html ??
          `${greeting(userName)}<p>We’ve saved you a place at <strong>${escapeHtml(event.eventTitle)}</strong>. Here’s when and where we’ll meet.</p>${eventDetails(event)}`,
        action: rendered ? undefined : { label: "View event details", url },
      }),
    },
    idempotencyKey ? { idempotencyKey } : undefined,
  );
  if (idempotencyKey && result?.error)
    throw new Error("Registration email could not be delivered.");
}

/**
 * Send cancellation confirmation email.
 */
export async function sendCancellationConfirmation(
  to: string,
  userName: string,
  event: EventEmailData,
  calendarInvite?: EmailCalendarInvite,
) {
  const resend = getResend();
  if (!resend) return;

  await resend.emails.send({
    from: emailFrom(event.brand),
    to,
    attachments: calendarAttachments(calendarInvite),
    subject: `Registration cancelled: ${event.eventTitle}`,
    html: renderEmailLayout({
      brand: event.brand,
      title: "Your place has been released",
      body: `${greeting(userName)}<p>We’ve cancelled your registration for <strong>${escapeHtml(event.eventTitle)}</strong>. If your plans change, you’re welcome to register again.</p>`,
      action: { label: "Register again", url: eventUrl(event.eventSlug) },
    }),
  });
}

/**
 * Send waitlist promotion email (when a spot opens up).
 */
export async function sendWaitlistPromotion(
  to: string,
  userName: string,
  event: EventEmailData,
  calendarInvite?: EmailCalendarInvite,
  payment?: { checkoutUrl?: string },
) {
  const resend = getResend();
  if (!resend) return;

  await resend.emails.send({
    from: emailFrom(event.brand),
    to,
    attachments: payment ? undefined : calendarAttachments(calendarInvite),
    subject: payment
      ? `A ticket is available: ${event.eventTitle}`
      : `You got a spot! ${event.eventTitle}`,
    html: renderEmailLayout({
      brand: event.brand,
      title: payment ? "A ticket is available" : "A place opened up for you",
      body: `${greeting(userName)}<p>${payment ? `A place is available at <strong>${escapeHtml(event.eventTitle)}</strong>. Complete your ticket purchase to confirm it. A checkout reservation lasts 30 minutes.` : `You’ve moved off the waitlist. We’ve saved you a place at <strong>${escapeHtml(event.eventTitle)}</strong>.`}</p>${eventDetails(event)}`,
      action: {
        label: payment ? "Complete ticket purchase" : "View event details",
        url: payment?.checkoutUrl ?? eventUrl(event.eventSlug),
      },
    }),
  });
}

type SendEmailMessage = Parameters<Resend["emails"]["send"]>[0];

/**
 * Send one email, waiting and trying once more if Resend says we are sending
 * too fast. For loops that mail every attendee of an event in a row.
 * Returns whether Resend accepted it.
 */
async function sendPaced(
  resend: Resend,
  message: SendEmailMessage,
): Promise<boolean> {
  const first = await resend.emails.send(message);
  if (!first.error) return true;
  if (first.error.name !== "rate_limit_exceeded") {
    console.error("Email send failed:", first.error);
    return false;
  }
  await new Promise((resolve) => setTimeout(resolve, 1000));
  const retry = await resend.emails.send(message);
  if (retry.error) console.error("Email send failed:", retry.error);
  return !retry.error;
}

/**
 * Tell a registered member their event's time, place or name changed. The
 * attached invite updates the entry already in their calendar.
 */
export async function sendEventChangedEmail(
  to: string,
  userName: string,
  event: EventEmailData,
  calendarInvite?: EmailCalendarInvite,
): Promise<boolean> {
  const resend = getResend();
  if (!resend) return false;

  return sendPaced(resend, {
    from: emailFrom(event.brand),
    to,
    attachments: calendarAttachments(calendarInvite),
    subject: `Event updated: ${event.eventTitle}`,
    html: renderEmailLayout({
      brand: event.brand,
      title: "A change to your event",
      body: `${greeting(userName)}<p>You’re still registered for <strong>${escapeHtml(event.eventTitle)}</strong>. Here are the updated details.</p>${eventDetails(event)}${calendarInvite ? "<p>The attached invite updates the event in your calendar.</p>" : ""}`,
      action: { label: "View event details", url: eventUrl(event.eventSlug) },
    }),
  });
}

/**
 * Tell a registered member their event was cancelled by the organizer. The
 * attached cancel removes it from their calendar.
 */
export async function sendEventCancelledEmail(
  to: string,
  userName: string,
  event: EventEmailData,
  calendarInvite?: EmailCalendarInvite,
): Promise<boolean> {
  const resend = getResend();
  if (!resend) return false;

  return sendPaced(resend, {
    from: emailFrom(event.brand),
    to,
    attachments: calendarAttachments(calendarInvite),
    subject: `Event cancelled: ${event.eventTitle}`,
    html: renderEmailLayout({
      brand: event.brand,
      title: "This event has been cancelled",
      body: `${greeting(userName)}<p>We’re sorry we won’t get to see you at <strong>${escapeHtml(event.eventTitle)}</strong> on ${escapeHtml(event.eventDate)}. The organizer has cancelled the event.</p>${calendarInvite ? "<p>The attached update removes it from your calendar.</p>" : ""}`,
      action: {
        label: "Find another event",
        url: "https://www.aitcommunity.org/en/events",
      },
    }),
  });
}

interface SponsorApplicationEmailData {
  companyName: string;
  tier: string;
  contactName: string;
  contactEmail: string;
}

/**
 * Send confirmation to applicant after submitting sponsor application.
 */
export async function sendSponsorApplicationConfirmation(
  to: string,
  contactName: string,
  data: SponsorApplicationEmailData,
) {
  const resend = getResend();
  if (!resend) return;

  await resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: `Application received - ${data.tier} sponsorship`,
    html: renderEmailLayout({
      title: "Thanks for reaching out",
      body: `${greeting(contactName)}<p>We’ve received the <strong>${escapeHtml(data.tier)}</strong> sponsorship application for ${escapeHtml(data.companyName)}. Our team will take a look and get back to you shortly.</p>`,
    }),
  });
}

/**
 * Notify AIT team of new sponsor application.
 */
export async function sendSponsorApplicationNotification(
  data: SponsorApplicationEmailData,
) {
  const resend = getResend();
  if (!resend) return;

  await resend.emails.send({
    from: FROM_EMAIL,
    to: "info@aitcommunity.org",
    subject: `New sponsor application: ${data.companyName} (${data.tier})`,
    html: renderEmailLayout({
      title: "A new sponsorship application",
      body: `<p><strong>${escapeHtml(data.companyName)}</strong> has applied for the ${escapeHtml(data.tier)} sponsorship tier.</p><p>Your contact is ${escapeHtml(data.contactName)} (${escapeHtml(data.contactEmail)}).</p>`,
      action: {
        label: "Review application",
        url: "https://aitcommunity.org/admin/collections/sponsor-applications",
      },
    }),
  });
}

/**
 * Welcome email sent to sponsor on application approval.
 */
export async function sendSponsorWelcome(
  to: string,
  contactName: string,
  data: SponsorApplicationEmailData,
) {
  const resend = getResend();
  if (!resend) return;

  await resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: `Welcome aboard, ${data.companyName}!`,
    html: renderEmailLayout({
      title: "Welcome aboard",
      body: `${greeting(contactName)}<p>We’re glad to welcome <strong>${escapeHtml(data.companyName)}</strong> as a ${escapeHtml(data.tier)} sponsor. Thanks for helping our community bring people together.</p><p>Our team will be in touch with next steps.</p>`,
    }),
  });
}

/**
 * Welcome email sent when a new member joins.
 */
export async function sendMemberWelcome(to: string, displayName: string) {
  const resend = getResend();
  if (!resend) return;

  await resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: `Welcome to AIT Community, ${displayName}!`,
    html: renderEmailLayout({
      title: `Welcome, ${displayName}!`,
      body: `<p>Come say hello in the forum. What are you building, or what are you curious about?</p><p>If you’re just getting started, a question makes a great first post. We’d love to hear yours.</p>`,
      footer: `<p>You can also <a href="https://www.aitcommunity.org/en/communities">find a challenge</a>, <a href="https://www.aitcommunity.org/en/agents">try your agent on the benchmark</a>, or <a href="https://www.aitcommunity.org/en/events">meet people at an event</a>.</p>`,
      action: {
        label: "Introduce yourself",
        url: "https://www.aitcommunity.org/en/community",
      },
    }),
  });
}

/**
 * Invite an external person to be a hackathon organizer/judge. The link points at
 * the normal signup flow carrying the invite code; the Better Auth user.create
 * hook redeems the invite on first signup. Non-blocking when Resend is unset.
 */
export async function sendHackathonStaffInvite(
  to: string,
  role: "organizer" | "judge",
  challengeTitle: string,
  signupUrl: string,
  brand?: EmailBrand,
) {
  const resend = getResend();
  if (!resend) return;
  const roleLabel = role === "organizer" ? "an organizer" : "a judge";
  await resend.emails.send({
    from: emailFrom(brand),
    to,
    subject: `You're invited to be ${roleLabel} for "${challengeTitle}"`,
    html: renderEmailLayout({
      brand,
      showBanner: true,
      title: `Will you join us as ${roleLabel}?`,
      body: `<p>We’d love your help as ${roleLabel} for <strong>${escapeHtml(challengeTitle)}</strong>. Create an account to accept your invitation. The invite is open for ${STAFF_INVITE_TTL_DAYS} days.</p>`,
      action: { label: "Accept invitation", url: signupUrl },
    }),
  });
}

/**
 * Confirmation email when a challenge solution is submitted.
 */
export async function sendChallengeSubmissionConfirmation(
  to: string,
  displayName: string,
  challengeTitle: string,
  _challengeSlug: string,
  brand?: EmailBrand,
) {
  const resend = getResend();
  if (!resend) return;

  await resend.emails.send({
    from: emailFrom(brand),
    to,
    subject: `Solution submitted: ${challengeTitle}`,
    html: renderEmailLayout({
      brand,
      title: "We’ve received your solution",
      body: `${greeting(displayName)}<p>Thanks for sharing your work on <strong>${escapeHtml(challengeTitle)}</strong>. Your solution is now waiting for review.</p>`,
      action: {
        label: "Explore communities",
        url: "https://www.aitcommunity.org/en/communities",
      },
    }),
  });
}

/** Link-only Hub DM ping. Never interpolates the message or invite copy. */
export async function sendHubDmPingEmail(
  to: string,
  opts: { locale: HubMailLocale; hubUrl: string },
) {
  const resend = getResend();
  if (!resend) return false;
  const copy = hubDmMailCopy(opts.locale);
  await resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: copy.subject,
    html: renderHubDmPingHtml(opts.locale, opts.hubUrl),
  });
  return true;
}

/** Link-only email to a member someone mentioned in a post. */
export async function sendPostMentionEmail(
  to: string,
  opts: {
    locale: HubMailLocale;
    mail: PostMentionMail;
    urls: { post: string; manage: string };
  },
) {
  const resend = getResend();
  if (!resend) return false;
  const { error } = await resend.emails.send({
    from: emailFrom(opts.mail.brand ?? { name: opts.mail.communityName }),
    to,
    subject: postMentionMailCopy(opts.locale, opts.mail).subject,
    html: renderPostMentionHtml(opts.locale, opts.mail, opts.urls),
    text: renderPostMentionText(opts.locale, opts.mail, opts.urls),
  });
  return !error;
}

/** Link-only email to a post's author when someone comments on it. */
export async function sendPostCommentEmail(
  to: string,
  opts: {
    locale: HubMailLocale;
    mail: PostCommentMail;
    urls: MemberPingUrls;
  },
) {
  const resend = getResend();
  if (!resend) return false;
  const copy = postCommentMailCopy(opts.locale, opts.mail);
  const { error } = await resend.emails.send({
    from: emailFrom(opts.mail.brand ?? { name: opts.mail.communityName }),
    to,
    subject: copy.subject,
    html: renderMemberPingHtml(opts.locale, copy, opts.mail, opts.urls),
    text: renderMemberPingText(copy, opts.mail, opts.urls),
  });
  return !error;
}

/** Send the consolidated weekly Hub digest. A Resend rejection throws so the
 *  caller can log it; a missing API key still reports "not sent". */
export async function sendHubDigestEmail(
  to: string,
  html: string,
  text: string,
  headers?: Record<string, string>,
) {
  const resend = getResend();
  if (!resend) return false;
  const { error } = await resend.emails.send({
    from: FROM_EMAIL,
    to,
    subject: "Your weekly AIT digest",
    html,
    text,
    ...(headers ? { headers } : {}),
  });
  if (error) {
    const message =
      typeof error === "object" &&
      error !== null &&
      "message" in error &&
      typeof error.message === "string"
        ? error.message
        : "unknown Resend error";
    throw new Error(`Resend rejected the digest email: ${message}`);
  }
  return true;
}

/** Send a community broadcast announcement email. Returns whether it was sent. */
export async function sendBroadcastEmail(
  to: string,
  subject: string,
  body: string,
  /** A button under the text (an absolute URL in production). */
  link?: { label: string; url: string },
  brand?: EmailBrand,
) {
  const resend = getResend();
  if (!resend) return false;
  const manage = `https://www.aitcommunity.org/en${NOTIFICATION_SETTINGS_HREF}`;
  const { error } = await resend.emails.send({
    from: emailFrom(brand),
    to,
    subject,
    html: renderEmailLayout({
      brand,
      title: subject,
      showBanner: true,
      body: `<p>${escapeHtml(body).replace(/\r?\n/g, "<br>")}</p>`,
      action: link,
      footer: `<a href="${manage}">Manage notifications</a>`,
    }),
    text: [
      body,
      ...(link ? ["", `${link.label}: ${link.url}`] : []),
      "",
      "—",
      `${brand?.name ?? EMAIL_SENDER.name} · Manage notifications: ${manage}`,
    ].join("\n"),
  });
  return !error;
}

/** Send a transactional reminder to a member who registered for an event.
 *  Ceiling-EXEMPT (member opted in by registering). */
export async function sendEventReminderEmail(
  to: string,
  event: { title: string; whenText: string; slug: string; brand?: EmailBrand },
) {
  const resend = getResend();
  if (!resend) return false;
  await resend.emails.send({
    from: emailFrom(event.brand),
    to,
    subject: `Reminder: ${event.title}`,
    html: renderEmailLayout({
      brand: event.brand,
      title: "Coming up soon",
      body: `<p>A quick reminder that <strong>${escapeHtml(event.title)}</strong> is coming up on ${escapeHtml(event.whenText)}.</p>`,
      action: { label: "View event details", url: eventUrl(event.slug) },
    }),
  });
  return true;
}

/**
 * Notify thread author when someone replies to their forum thread.
 */
export async function sendForumReplyNotification(
  to: string,
  authorName: string,
  replierName: string,
  threadTitle: string,
  threadSlug: string,
  brand?: EmailBrand,
) {
  const resend = getResend();
  if (!resend) return;

  await resend.emails.send({
    from: emailFrom(brand),
    to,
    subject: `${replierName} replied to your thread`,
    html: renderEmailLayout({
      brand,
      title: "Your conversation continues",
      body: `${greeting(authorName)}<p><strong>${escapeHtml(replierName)}</strong> replied to your thread, “${escapeHtml(threadTitle)}”.</p>`,
      action: {
        label: "Read the reply",
        url: `https://www.aitcommunity.org/en/community/${encodeURIComponent(threadSlug)}`,
      },
    }),
  });
}

/**
 * Tell a human a storyline draft is waiting. Tests and previews never reach
 * Resend for a member address; the only test recipient is greg@klevox.com.
 */
export async function sendStorylineDraftReviewEmail(
  to: string,
  opts: { title: string; reviewUrl: string },
  env: StorylineMailEnv = {
    VERCEL_ENV: process.env.VERCEL_ENV,
    NODE_ENV: process.env.NODE_ENV,
  },
): Promise<boolean> {
  return sendGatedEmail(to, renderStorylineDraftReviewEmail(opts), env, {
    refusedMessage: "Storyline review email refused",
    rejectedMessage: "Resend rejected the storyline draft email",
    logPrefix: "storyline-draft-review",
    retryOnRateLimit: false,
  });
}

/**
 * Tell a member a news story was published. Same gate as draft review:
 * tests and previews never reach Resend for a member address. Production
 * emails the real recipient. The only other recipient is greg@klevox.com.
 */
export async function sendStorylineAnnounceEmail(
  to: string,
  message: {
    subject: string;
    html: string;
    text: string;
    headers?: Record<string, string>;
  },
  env: StorylineAnnounceEnv = {
    VERCEL_ENV: process.env.VERCEL_ENV,
    NODE_ENV: process.env.NODE_ENV,
  },
): Promise<boolean> {
  return sendGatedEmail(to, message, env, {
    refusedMessage: "Storyline announcement email refused",
    rejectedMessage: "Resend rejected the storyline announcement",
    logPrefix: "news-storyline-announce",
    retryOnRateLimit: true,
  });
}

/** Shared recipient gate and Resend error handling for storyline and magazine mail. */
export async function sendGatedEmail(
  to: string,
  message: {
    brand?: EmailBrand;
    subject: string;
    html: string;
    text: string;
    headers?: Record<string, string>;
  },
  env: MailEnv,
  opts: {
    refusedMessage: string;
    rejectedMessage: string;
    logPrefix: string;
    retryOnRateLimit: boolean;
    onRejected?: "throw" | "refuse";
    recipient?: (to: string) => string | null;
  },
): Promise<boolean> {
  const recipient = (
    opts.recipient ?? ((address) => gatedMailRecipient(address, env))
  )(to);
  if (!recipient) return false;
  if (process.env.NODE_ENV === "test" && recipient !== MAIL_TEST_RECIPIENT) {
    throw new Error(opts.refusedMessage);
  }
  const resend = getResend();
  if (!resend) return false;
  const payload = {
    from: emailFrom(message.brand),
    to: recipient,
    subject: message.subject,
    html: message.html,
    text: message.text,
    headers: message.headers,
  };
  let { error } = await resend.emails.send(payload);
  if (error?.name === "rate_limit_exceeded" && opts.retryOnRateLimit) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    ({ error } = await resend.emails.send(payload));
  }
  if (!error) return true;
  console.error(`${opts.logPrefix}: resend rejected the email`, error.name);
  if (opts.onRejected === "refuse") return false;
  throw new Error(opts.rejectedMessage);
}
