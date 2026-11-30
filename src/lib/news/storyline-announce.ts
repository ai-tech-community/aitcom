import { renderEmailLayout, escapeHtml } from "@/lib/email/layout";
import { CANONICAL_PRODUCTION_ORIGIN } from "@/server/better-auth/base-url";

import type { StorylineMailEnv } from "./storyline-draft-review";

/** Environment the announcement cron reads. Fan-out needs no extra flag. */
export type StorylineAnnounceEnv = StorylineMailEnv;

/**
 * Production emails every member who has not opted out.
 * Preview, local, and test runs do not.
 */
export function storylineAnnounceFanoutEnabled(
  env: StorylineAnnounceEnv,
): boolean {
  return env.VERCEL_ENV === "production" && env.NODE_ENV === "production";
}

export function storylinePublicUrl(slug: string): string {
  return `${CANONICAL_PRODUCTION_ORIGIN}/en/news/stories/${encodeURIComponent(slug)}`;
}

export function storylineUnsubscribeUrl(token: string): string {
  return `${CANONICAL_PRODUCTION_ORIGIN}/en/unsubscribe?t=${encodeURIComponent(token)}`;
}

/** Stories published before `published_at` existed stay null and are not mailed. */
export function storylineAwaitingAnnouncement(story: {
  status: string;
  publishedAt: Date | null;
  announcedAt: Date | null;
}): boolean {
  return (
    story.status === "published" &&
    story.publishedAt != null &&
    story.announcedAt == null
  );
}

/**
 * Title, the story's stored overview, and the public link.
 * An empty overview is left out. Nothing here is generated.
 */
export function renderStorylineAnnounceEmail(opts: {
  title: string;
  summary: string;
  storyUrl: string;
  unsubscribeUrl: string;
}): { subject: string; html: string; text: string } {
  const title = opts.title.trim() || "A news story";
  const summary = opts.summary.trim();
  const lines = [title, ""];
  if (summary) lines.push(summary, "");
  lines.push(
    opts.storyUrl,
    "",
    `Unsubscribe: ${opts.unsubscribeUrl}`,
    "",
    "AIT Community",
  );
  const summaryHtml = summary ? `<p>${escapeHtml(summary)}</p>` : "";
  const html = renderEmailLayout({
    title,
    body: summaryHtml,
    action: { label: "Read the story", url: opts.storyUrl },
    footer: `<a href="${escapeHtml(opts.unsubscribeUrl)}">Unsubscribe</a>`,
  });
  return { subject: title, html, text: lines.join("\n") };
}
