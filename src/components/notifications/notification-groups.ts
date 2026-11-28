import type { RouterOutputs } from "@/trpc/react";

export type Notice =
  RouterOutputs["notifications"]["list"]["notifications"][number];

type NoticeSubject = "challenge" | "event" | "post" | "project";

const groupObjects = new Map<string, readonly [NoticeSubject, string]>([
  ["hackathon_staff_grant", ["challenge", "challengeId"]],
  ["hackathon_certificate", ["challenge", "challengeId"]],
  ["event_organizer", ["event", "eventId"]],
  ["event_reminder", ["event", "eventId"]],
  ["event_conflict", ["event", "eventId"]],
  ["event_submitted", ["event", "eventId"]],
  ["event_approved", ["event", "eventId"]],
  ["event_rejected", ["event", "eventId"]],
  ["post_mention", ["post", "postId"]],
  ["post_reported", ["post", "postId"]],
  ["launchpad_vote", ["project", "projectId"]],
  ["launchpad_comment", ["project", "projectId"]],
  ["launchpad_reply", ["project", "projectId"]],
]);

export function groupNotices(items: Notice[]) {
  const groups = new Map<string, Notice[]>();
  for (const item of items) {
    const [kind, property] = groupObjects.get(item.type) ?? [];
    const object = property && item.metadata?.[property];
    const key =
      (typeof object === "string" && object.length > 0) ||
      typeof object === "number"
        ? `${kind}:${object}`
        : item.id;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return [...groups].map(([key, notices]) => ({
    key,
    notices,
    newest: notices[0]!,
    kind: groupObjects.get(notices[0]!.type)?.[0],
  }));
}

/** The compact row clamps the preview visually. The inbox keeps the Markdown. */
export function noticePreview(content: string) {
  return content
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}
