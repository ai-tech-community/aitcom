"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import { TRPCClientError } from "@trpc/client";
import { useEffect, useState } from "react";

import {
  SEARCH_MIN_LENGTH,
  SEARCH_RESULT_LIMIT,
  type SearchGroup,
  type SearchResult,
} from "@/lib/communities/header-search";
import { eventStartInstant } from "@/lib/event-time";
import { lexicalPlainText } from "@/lib/lexical-text";
import { matchingExcerpt } from "@/lib/communities/search-match";
import { profileTabHref } from "@/lib/member-profile-routes";
import { api, type RouterInputs } from "@/trpc/react";

type RosterCursor = RouterInputs["communities"]["getMembers"]["cursor"];

function matches(query: string, ...fields: (string | null | undefined)[]) {
  const text = fields.filter(Boolean).join(" ").toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .every((term) => text.includes(term));
}

/** These read APIs intentionally answer like a missing source when it is private. */
function sourceUnavailable(error: unknown) {
  return (
    error instanceof TRPCClientError &&
    (error.data?.code === "NOT_FOUND" ||
      error.data?.code === "FORBIDDEN" ||
      error.data?.code === "UNAUTHORIZED")
  );
}

export function usePageFinderResults(
  query: string,
  slug: string | undefined,
  open: boolean,
) {
  const { client } = api.useUtils();
  const [settled, setSettled] = useState<typeof query>();
  const searchable = open && query.length >= SEARCH_MIN_LENGTH;
  useEffect(() => {
    if (!searchable) return;
    const timer = window.setTimeout(() => setSettled(query), 230);
    return () => window.clearTimeout(timer);
  }, [query, searchable]);

  const options = { enabled: searchable && query === settled, retry: false };
  const limit = SEARCH_RESULT_LIMIT;
  // Query keys use the live term. Moving away from a key detaches its observer
  // and the signal cancels any request for that obsolete search.
  const threads = useInfiniteQuery({
    ...options,
    queryKey: ["page-finder", "threads", slug, query],
    initialPageParam: 1,
    queryFn: async ({ pageParam, signal }) => {
      const result = await client.forum.getThreads.query(
        { search: query, limit, page: pageParam, communitySlug: slug },
        { signal },
      );
      return {
        items: result.threads.map(
          (thread): SearchResult => ({
            href: `${slug ? `/communities/${slug}` : ""}/forum/${thread.slug}`,
            title: thread.title,
            detail: matchingExcerpt(lexicalPlainText(thread.content), query),
            meta: {
              kind: "thread",
              author: thread.authorName,
              date: thread.createdAt,
            },
          }),
        ),
        next: result.hasNextPage ? pageParam + 1 : undefined,
      };
    },
    getNextPageParam: (last) => last.next,
  });
  const roster = useInfiniteQuery({
    ...options,
    enabled: options.enabled && !!slug,
    queryKey: ["page-finder", "roster", slug, query],
    initialPageParam: null as RosterCursor,
    queryFn: async ({ pageParam, signal }) => {
      const result = await client.communities.getMembers.query(
        { slug: slug!, q: query, limit, cursor: pageParam },
        { signal },
      );
      return {
        items: result.items.flatMap((person): SearchResult[] =>
          person.canOpenProfile && person.displayName
            ? [
                {
                  href: profileTabHref(person.userId, "overview"),
                  title: person.displayName,
                  detail: person.bio ?? undefined,
                  meta: {
                    kind: "member",
                    role:
                      person.role === "owner" ||
                      person.role === "admin" ||
                      person.role === "moderator"
                        ? person.role
                        : "member",
                  },
                },
              ]
            : [],
        ),
        next: result.nextCursor,
      };
    },
    getNextPageParam: (last) => last.next,
  });
  const directory = useInfiniteQuery({
    ...options,
    enabled: options.enabled && !slug,
    queryKey: ["page-finder", "directory", query],
    initialPageParam: 0,
    queryFn: async ({ pageParam, signal }) => {
      const result = await client.members.listMembers.query(
        { search: query, limit, cursor: pageParam },
        { signal },
      );
      return {
        items: result.items.map(
          ({ profile }): SearchResult => ({
            href: profileTabHref(profile.userId, "overview"),
            title: profile.displayName,
            detail: profile.company ?? undefined,
          }),
        ),
        next: result.nextCursor,
      };
    },
    getNextPageParam: (last) => last.next,
  });
  const events = api.events.getCommunityEvents.useQuery(
    { communitySlug: slug ?? "" },
    {
      ...options,
      enabled: options.enabled && !!slug,
      trpc: { abortOnUnmount: true },
    },
  );
  const courses = api.classrooms.list.useQuery(
    { communitySlug: slug ?? "" },
    {
      ...options,
      enabled: options.enabled && !!slug,
      trpc: { abortOnUnmount: true },
    },
  );
  const kinds: SearchGroup[] = slug
    ? ["threads", "events", "members", "courses"]
    : ["threads", "members"];
  const pageGroups = { threads, members: slug ? roster : directory };
  const sources = { ...pageGroups, events, courses };

  return kinds
    .filter((kind) => !sourceUnavailable(sources[kind].error))
    .map((kind) => {
      if (kind === "threads" || kind === "members") {
        const source = pageGroups[kind];
        return {
          kind,
          items: searchable
            ? (source.data?.pages.flatMap((page) => page.items) ?? [])
            : [],
          loading: searchable && source.isPending && !source.isError,
          failed: searchable && source.isError,
          more: searchable && source.hasNextPage,
          fetchingMore: source.isFetchingNextPage,
          loadMore: () => source.fetchNextPage(),
          retry: () =>
            source.isFetchNextPageError
              ? source.fetchNextPage()
              : source.refetch(),
        };
      }

      const source = kind === "events" ? events : courses;
      const items: SearchResult[] =
        kind === "events"
          ? (events.data ?? []).flatMap((event): SearchResult[] => {
              if (
                event.source !== "native" ||
                !event.slug ||
                !matches(query, event.title, event.city, event.location)
              )
                return [];
              return [
                {
                  href: `/events/${event.slug}`,
                  title: event.title,
                  meta: {
                    kind: "event",
                    date: event.startTime
                      ? (eventStartInstant(event)?.toISOString() ?? event.date)
                      : event.date,
                    timed: !!event.startTime,
                    online: event.format === "online",
                    place: event.city ?? event.location ?? "",
                  },
                },
              ];
            })
          : (courses.data ?? []).flatMap((course): SearchResult[] =>
              matches(query, course.title, course.summary, course.authorName)
                ? [
                    {
                      href: `/communities/${slug}/classroom/${course.slug}`,
                      title: course.title,
                      detail: course.summary ?? undefined,
                      meta: {
                        kind: "course",
                        author: course.authorName,
                        date: course.createdAt,
                      },
                    },
                  ]
                : [],
            );
      return {
        kind,
        items: searchable ? items : [],
        loading: searchable && source.isPending,
        failed: searchable && source.isError,
        more: false,
        fetchingMore: false,
        loadMore: undefined,
        retry: () => source.refetch(),
      };
    });
}
