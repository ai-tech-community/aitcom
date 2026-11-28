"use client";

import { ArrowLeft, Lock, MoreHorizontal, Pin } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getInitials } from "@/lib/avatar";
import type { ForumReplyActivity } from "@/server/communities/live-forum-replies";
import type { ForumThread } from "@/payload-types";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { RelativeTime } from "@/components/ui/relative-time";
import { cn } from "@/lib/utils";
import { RoleBadge } from "./role-badge";

export function ForumBackLink({
  href,
}: {
  href: React.ComponentProps<typeof Link>["href"];
}) {
  const t = useTranslations("redesign.discussions");
  return (
    <Button
      asChild
      variant="ghost"
      className="text-muted-foreground -ms-3 min-h-11 motion-reduce:transition-none"
    >
      <Link href={href}>
        <ArrowLeft aria-hidden="true" className="rtl:rotate-180" />
        {t("backToForum")}
      </Link>
    </Button>
  );
}

export function DiscussionAvatar({
  name,
  large,
}: {
  name?: string | null;
  large?: boolean;
}) {
  return (
    <Avatar aria-hidden="true" className={cn("size-8", large && "size-10")}>
      <AvatarFallback className="text-xs font-semibold">
        {getInitials(name ?? "") || "?"}
      </AvatarFallback>
    </Avatar>
  );
}

export function DiscussionByline({
  entry,
  showDate = false,
  authorMarker,
}: {
  entry: Pick<
    ForumThread,
    "authorName" | "authorRole" | "createdAt" | "isEdited"
  >;
  showDate?: boolean;
  authorMarker?: React.ReactNode;
}) {
  const t = useTranslations("forum");
  return (
    <div className="text-muted-foreground flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      <span
        dir="auto"
        className={cn(
          "wrap-anywhere",
          showDate && "text-foreground font-medium",
        )}
      >
        {entry.authorName ?? t("member")}
      </span>
      <RoleBadge role={entry.authorRole} redesigned />
      {authorMarker}
      {showDate && (
        <>
          <RelativeTime date={entry.createdAt} className="text-xs" />
          {entry.isEdited && <span className="text-xs">{t("edited")}</span>}
        </>
      )}
    </div>
  );
}

export function ThreadActivity({
  createdAt,
  lastReply,
}: {
  createdAt: string;
  lastReply?: ForumReplyActivity | null;
}) {
  const t = useTranslations("redesign.discussions");
  const time = () => (
    <RelativeTime
      date={lastReply?.createdAt ?? createdAt}
      className="font-sans"
    />
  );

  return (
    <span className="text-muted-foreground text-xs wrap-anywhere">
      {lastReply?.authorName
        ? t.rich("lastReplyBy", {
            time,
            name: lastReply.authorName,
            author: (name) => <bdi>{name}</bdi>,
          })
        : t.rich(lastReply ? "lastReply" : "started", { time })}
    </span>
  );
}

export function ThreadViewCount({ count }: { count?: number | null }) {
  const t = useTranslations("redesign.discussions");
  if (count == null || count <= 0) return null;

  return (
    <span className="text-muted-foreground text-xs whitespace-nowrap">
      {t.rich("threadViews", {
        count,
        number: (value) => (
          <span className="font-mono tabular-nums">{value}</span>
        ),
      })}
    </span>
  );
}

export function ThreadLabels({
  thread,
  showPinned = true,
}: {
  thread: Pick<ForumThread, "category" | "isPinned" | "isLocked">;
  showPinned?: boolean;
}) {
  const t = useTranslations("forum");
  const td = useTranslations("redesign.discussions");
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
      <Badge variant="secondary" className="rounded-md font-sans">
        {t(thread.category)}
      </Badge>
      {showPinned && thread.isPinned && (
        <Badge variant="secondary" className="rounded-md font-sans">
          <Pin aria-hidden="true" className="size-3" />
          {t("pinned")}
        </Badge>
      )}
      {thread.isLocked && (
        <Badge variant="secondary" className="rounded-md font-sans">
          <Lock aria-hidden="true" className="size-3" />
          {td("locked")}
        </Badge>
      )}
    </div>
  );
}

export function DiscussionMenu({
  label,
  children,
  onCloseAutoFocus,
  triggerRef,
}: {
  label: string;
  children: React.ReactNode;
  onCloseAutoFocus?: (event: Event) => void;
  triggerRef?: React.Ref<HTMLButtonElement>;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={label}
          ref={triggerRef}
          className="text-muted-foreground min-h-11 min-w-11 motion-reduce:transition-none"
        >
          <MoreHorizontal aria-hidden="true" size={18} />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        onCloseAutoFocus={onCloseAutoFocus}
        className="motion-reduce:animate-none [&_[role=menuitem]]:min-h-11 sm:[&_[role=menuitem]]:min-h-8"
      >
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
