export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;
export const SEARCH_PREVIEW_LIMIT = 3;
export const SEARCH_RESULT_LIMIT = 24;
export const SEARCH_GROUPS = [
  "threads",
  "events",
  "members",
  "courses",
] as const;

export type SearchGroup = (typeof SEARCH_GROUPS)[number];
export type SearchResult = {
  href: string;
  title: string;
  detail?: string;
  meta?:
    | { kind: "thread"; author?: string | null; date: string }
    | {
        kind: "event";
        date: string;
        timed: boolean;
        place: string;
        online: boolean;
      }
    | { kind: "member"; role: "owner" | "admin" | "moderator" | "member" }
    | { kind: "course"; author?: string | null; date: string };
};
