"use client";

import { useFormatter, useTranslations } from "next-intl";
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  MessageSquareText,
  UsersRound,
} from "lucide-react";

import { CommandItem } from "@/components/ui/command";
import type {
  SearchGroup,
  SearchResult,
} from "@/lib/communities/header-search";
import { searchMatchPattern } from "@/lib/communities/search-match";

const icons = {
  threads: MessageSquareText,
  events: CalendarDays,
  members: UsersRound,
  courses: BookOpen,
};

export function SearchMatch({ text, query }: { text: string; query: string }) {
  const pattern = searchMatchPattern(query);
  if (!pattern) return text;
  const parts = [];
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    parts.push(
      text.slice(end, match.index),
      <mark
        key={match.index}
        className="bg-highlight text-highlight-foreground rounded-xs"
      >
        {match[0]}
      </mark>,
    );
    end = match.index + match[0].length;
  }
  parts.push(text.slice(end));
  return parts;
}

function ResultMetadata({
  item,
  query,
}: {
  item: SearchResult;
  query: string;
}) {
  const t = useTranslations("redesign.notificationsSearch.search");
  const roles = useTranslations("communities.roles");
  const format = useFormatter();
  const { meta } = item;
  const pieces: string[] = [];
  const day = (date: string, timed = false, calendarDay = false) => {
    const value = new Date(
      calendarDay ? `${date.slice(0, 10)}T12:00:00` : date,
    );
    return Number.isNaN(value.getTime())
      ? date
      : format.dateTime(value, {
          dateStyle: "medium",
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          ...(timed ? { timeStyle: "short" } : {}),
        });
  };
  switch (meta?.kind) {
    case "thread":
      if (meta.author) pieces.push(meta.author);
      pieces.push(day(meta.date));
      break;
    case "event":
      pieces.push(day(meta.date, meta.timed, !meta.timed));
      if (meta.online) pieces.push(t("online"));
      else if (meta.place) pieces.push(meta.place);
      break;
    case "member":
      pieces.push(roles(meta.role));
      break;
    case "course":
      if (meta.author) pieces.push(meta.author);
      break;
  }
  if (!pieces.length) return null;
  return (
    <span
      dir="auto"
      className="text-muted-foreground text-start text-xs leading-normal wrap-break-word"
    >
      <SearchMatch text={pieces.join(" · ")} query={query} />
    </span>
  );
}

export function SearchResultOption({
  kind,
  item,
  query,
  onSelect,
}: {
  kind: SearchGroup;
  item: SearchResult;
  query: string;
  onSelect: (href: string) => void;
}) {
  const Icon = icons[kind];
  return (
    <CommandItem
      value={`${kind}:${item.href}`}
      onSelect={() => onSelect(item.href)}
      className="data-[selected=true]:bg-secondary group min-h-11 cursor-pointer items-start gap-2.5 px-2.5 py-2.5"
    >
      <Icon className="mt-0.5" aria-hidden />
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span
          dir="auto"
          className="text-start leading-snug font-semibold wrap-break-word"
        >
          <SearchMatch text={item.title} query={query} />
        </span>
        <ResultMetadata item={item} query={query} />
        {item.detail && (
          <span
            dir="auto"
            className="text-foreground mt-0.5 text-start text-xs leading-relaxed wrap-break-word"
          >
            <SearchMatch text={item.detail} query={query} />
          </span>
        )}
      </span>
      <ArrowRight
        className="mt-0.5 size-3.5 opacity-0 group-data-[selected=true]:opacity-100"
        aria-hidden
      />
    </CommandItem>
  );
}
