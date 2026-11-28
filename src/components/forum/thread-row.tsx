"use client";

import { useFormatter, useNow, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { ForumReplyActivity } from "@/server/communities/live-forum-replies";
import type { ForumThread } from "@/payload-types";
import {
  DiscussionAvatar,
  DiscussionByline,
  ThreadLabels,
  ThreadViewCount,
} from "./discussion-ui";
import { ThreadActions } from "./thread-actions";

const ageUnits = [
  ["year", 365 * 24 * 60],
  ["month", 30 * 24 * 60],
  ["day", 24 * 60],
  ["hour", 60],
] as const;

function ThreadRowDetails({
  replyCount,
  viewCount,
  activityAt,
}: {
  replyCount: number;
  viewCount: ForumThread["viewCount"];
  activityAt: string;
}) {
  const t = useTranslations("redesign.discussions");
  const format = useFormatter();
  const now = useNow();
  const date = new Date(activityAt);
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - date.getTime()) / 60_000),
  );
  const [unit, size] = ageUnits.find(([, size]) => minutes >= size) ?? [
    "minute",
    1,
  ];
  const fullAge = format.relativeTime(date, now);

  return (
    <div className="text-muted-foreground col-start-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 font-sans text-xs lg:col-start-3 lg:justify-end">
      <span className="text-foreground whitespace-nowrap">
        {t.rich("rowReplies", {
          count: replyCount,
          number: (value) => (
            <span className="font-mono tabular-nums">{value}</span>
          ),
        })}
      </span>
      <ThreadViewCount count={viewCount} />
      <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
        <span aria-hidden="true">·</span>
        <time dateTime={date.toISOString()} title={fullAge}>
          <span aria-hidden="true" className="font-mono tabular-nums">
            {format.number(Math.floor(minutes / size), {
              style: "unit",
              unit,
              unitDisplay: "narrow",
            })}
          </span>
          <span className="sr-only">{fullAge}</span>
        </time>
      </span>
    </div>
  );
}

export function ThreadRow({
  thread,
  communitySlug,
  canModerate,
}: {
  thread: ForumThread & { lastReply?: ForumReplyActivity | null };
  communitySlug?: string;
  canModerate: boolean;
}) {
  const href = communitySlug
    ? `/communities/${communitySlug}/forum/${thread.slug}`
    : `/forum/${thread.slug}`;

  return (
    <li className="border-border flex items-start gap-1 border-b last:border-b-0">
      <Link
        href={href as never}
        className="hover:bg-muted/50 focus-visible:ring-ring grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 gap-y-2 rounded-md px-1 py-4 outline-none focus-visible:ring-2 focus-visible:ring-inset sm:px-2 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-x-4"
      >
        <div className="pt-0.5">
          <DiscussionAvatar name={thread.authorName} />
        </div>
        <div className="min-w-0 space-y-1.5">
          <h3
            dir="auto"
            className="text-foreground text-base leading-snug font-semibold tracking-tight wrap-anywhere sm:text-lg"
          >
            {thread.title}
          </h3>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <DiscussionByline entry={thread} />
            <ThreadLabels thread={thread} showPinned={false} />
          </div>
          {thread.imageUrl && (
            // Uploaded hosts are not limited to next/image's allow list.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={thread.imageUrl}
              alt={thread.imageAlt ?? ""}
              data-thread-image=""
              className="border-border mt-2 aspect-[2/1] w-full max-w-sm rounded-md border object-cover"
            />
          )}
        </div>
        <ThreadRowDetails
          replyCount={thread.replyCount ?? 0}
          viewCount={thread.viewCount}
          activityAt={thread.lastReply?.createdAt ?? thread.createdAt}
        />
      </Link>
      {canModerate && (
        <div className="mt-1.5">
          <ThreadActions thread={thread} canModerate />
        </div>
      )}
    </li>
  );
}
