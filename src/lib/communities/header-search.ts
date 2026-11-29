export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;
export const SEARCH_PREVIEW_LIMIT = 3;
export const SEARCH_RESULT_LIMIT = 24;
export const SEARCH_GROUPS = ["threads", "members", "courses"] as const;

export type SearchGroup = (typeof SEARCH_GROUPS)[number];
export type SearchResult = {
  id: string | number;
  href: string;
  communityId?: string | null;
  title: string;
  detail?: string;
  meta?:
    | { kind: "thread"; author?: string | null; date: string }
    | { kind: "member"; role: "owner" | "admin" | "moderator" | "member" }
    | { kind: "course"; author?: string | null; date: string };
};

/** The shell already has these names through its authorized membership read. */
export function searchCommunityNames(
  memberships: readonly { communityId?: string; name?: string }[],
) {
  const names = new Map<string, string>();
  for (const { communityId, name } of memberships) {
    if (communityId && name) names.set(communityId, name);
  }
  return names;
}
