"use client";

import { Fragment } from "react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { splitTextIntoLinks } from "@/lib/links";
import { splitMentions, type PostMention } from "@/lib/post-mentions";

/** A mention as shown: a link only when the member's profile is open. */
export type ShownMention = PostMention & { hasProfile?: boolean };

/**
 * Text with each "@Name" the post mentions shown as that member, in ink
 * (orange is kept for the one main action): a link to their profile,
 * always underlined so it reads as one without colour, or just the name in
 * medium weight when the profile is not open. A name reads in its own
 * direction and does not decide the direction of the text around it.
 */
function MentionedText({
  text,
  mentions,
}: {
  text: string;
  mentions: readonly ShownMention[];
}) {
  return (
    <>
      {splitMentions(text, mentions).map((part, index) =>
        !part.mention ? (
          <Fragment key={index}>{part.text}</Fragment>
        ) : part.mention.hasProfile ? (
          <Link
            key={index}
            dir="auto"
            href={`/members/${encodeURIComponent(part.mention.userId)}`}
            className="decoration-primary/60 hover:decoration-primary font-medium underline underline-offset-4"
          >
            {part.text}
          </Link>
        ) : (
          <span key={index} dir="auto" className="font-medium">
            {part.text}
          </span>
        ),
      )}
    </>
  );
}

/** rel for links members write: no opener access, no referrer, no SEO credit. */
export const USER_LINK_REL = "noopener noreferrer nofollow ugc";

/**
 * Plain user text with its web links made clickable and, when given, its
 * @mentions shown as members (never inside a link). Links open in a new
 * tab; a `[label](address)` link shows its label. Links read in ink with
 * an underline, like mentions (orange is kept for the one main action).
 * Everything else renders as text, so no user markup ever reaches the DOM.
 *
 * Links and mentions carry their own `dir`: that isolates them, so a web
 * address keeps its order inside Hebrew text, and the paragraph's
 * `dir="auto"` takes its direction from the words around them.
 */
export function LinkifiedText({
  text,
  mentions = [],
}: {
  text: string;
  mentions?: readonly ShownMention[];
}) {
  const t = useTranslations("communities.feed");
  return (
    <>
      {splitTextIntoLinks(text).map((segment, index) =>
        segment.kind === "link" ? (
          <a
            key={index}
            // An address always reads left to right; a label in its own words.
            dir={segment.label ? "auto" : "ltr"}
            href={segment.href}
            target="_blank"
            rel={USER_LINK_REL}
            className="decoration-foreground/40 hover:decoration-foreground [overflow-wrap:anywhere] underline underline-offset-4 transition-[text-decoration-color]"
          >
            {segment.label ?? segment.text}
            <span className="sr-only"> ({t("linkOpensInNewTab")})</span>
          </a>
        ) : (
          <MentionedText key={index} text={segment.text} mentions={mentions} />
        ),
      )}
    </>
  );
}
