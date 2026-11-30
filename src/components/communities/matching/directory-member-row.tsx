"use client";

import { useId } from "react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { showNewMemberBadge, type RosterCaption } from "@/lib/member-directory";
import { profileTabHref } from "@/lib/member-profile-routes";
import type { RouterOutputs } from "@/trpc/react";
import { Badge } from "@/components/ui/badge";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { MemberPreviewCard } from "@/components/members/member-preview-card";
import { RosterMessageAction } from "@/components/members/roster-message-action";
import { RosterCaptionText } from "@/components/members/roster-caption";
import { MemberIdentity } from "./member-identity";

const previewClassName =
  "max-h-[min(75dvh,var(--radix-hover-card-content-available-height))] w-80 max-w-[90vw] overflow-y-auto motion-reduce:animate-none";

export type DirectoryMember =
  RouterOutputs["communities"]["getMembers"]["items"][number];

/**
 * One person in a community's People directory. The row opens the member's
 * profile when the viewer may see it (the whole row is the click target),
 * and hovering it previews who they are. The server decides `canOpenProfile`
 * and `profile`, so a private profile is neither linked nor previewed.
 */
export function DirectoryMemberRow({
  member,
  viewerId,
  communityCreatedAt,
  caption,
}: {
  member: DirectoryMember;
  viewerId?: string | null;
  communityCreatedAt?: Date;
  caption?: RosterCaption;
}) {
  const t = useTranslations("communityMatching");
  const roles = useTranslations("communities.roles");
  const identity = (
    <MemberIdentity member={member} fallback={t("memberFallback")} />
  );
  if (viewerId !== undefined) {
    return (
      <PeopleRow
        member={member}
        viewerId={viewerId}
        communityCreatedAt={communityCreatedAt}
        caption={caption}
      />
    );
  }
  return (
    <li className="group relative flex items-start justify-between gap-4 py-4">
      <div className="min-w-0">
        <HoverCard openDelay={300} closeDelay={100}>
          <HoverCardTrigger asChild>
            {member.canOpenProfile ? (
              <Link
                href={profileTabHref(member.userId, "overview")}
                className="focus-visible:ring-ring/50 block rounded-md outline-none after:absolute after:inset-0 focus-visible:ring-[3px] group-hover:[&_[data-slot=member-name]]:underline"
              >
                {identity}
              </Link>
            ) : (
              <div>{identity}</div>
            )}
          </HoverCardTrigger>
          <HoverCardContent align="start" className={previewClassName}>
            <MemberPreview member={member} />
          </HoverCardContent>
        </HoverCard>
      </div>
      {member.role !== "member" && (
        <Badge variant="secondary">{roles(member.role)}</Badge>
      )}
    </li>
  );
}

function PeopleRow({
  member,
  viewerId,
  communityCreatedAt,
  caption,
}: {
  member: DirectoryMember;
  viewerId: string | null;
  communityCreatedAt?: Date;
  caption?: RosterCaption;
}) {
  const t = useTranslations("redesign.members");
  const legacy = useTranslations("communityMatching");
  const roles = useTranslations("communities.roles");
  const now = useNow();
  const captionId = useId();
  const name = member.displayName ?? legacy("memberFallback");
  const role = roles(member.role);
  const subtitle = member.role === "member" ? role : null;
  const captionIsRole = caption?.kind === "text" && caption.text === role;
  const isNew =
    communityCreatedAt &&
    showNewMemberBadge(member.joinedAt, communityCreatedAt, now);
  const identity = (
    <MemberIdentity
      member={member}
      fallback={name}
      spacious
      details={
        <div className="text-muted-foreground flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
          {member.role !== "member" && !captionIsRole && (
            <Badge variant="secondary">{role}</Badge>
          )}
          {(caption ?? subtitle) && (
            <span
              id={caption ? captionId : undefined}
              dir="auto"
              className="text-sm wrap-break-word"
            >
              {caption ? <RosterCaptionText caption={caption} /> : subtitle}
            </span>
          )}
          {!member.canOpenProfile && <span>{t("privateProfile")}</span>}
          {isNew && <Badge variant="outline">{t("newMember")}</Badge>}
        </div>
      }
    />
  );

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 py-2 sm:gap-x-6 sm:py-1.5">
      <HoverCard openDelay={300} closeDelay={100}>
        <HoverCardTrigger asChild>
          {member.canOpenProfile ? (
            <Link
              href={profileTabHref(member.userId, "overview")}
              aria-label={name}
              aria-describedby={caption ? captionId : undefined}
              className="focus-visible:ring-ring w-fit min-w-0 rounded-md underline-offset-4 outline-none focus-visible:ring-2 hover:[&_[data-slot=member-name]]:underline"
            >
              {identity}
            </Link>
          ) : (
            <div>{identity}</div>
          )}
        </HoverCardTrigger>
        <HoverCardContent align="start" className={previewClassName}>
          <MemberPreview member={member} />
        </HoverCardContent>
      </HoverCard>

      <RosterMessageAction
        memberId={member.userId}
        name={name}
        viewerId={viewerId}
        canOpenProfile={member.canOpenProfile}
      />
    </li>
  );
}

function MemberPreview({ member }: { member: DirectoryMember }) {
  const t = useTranslations("communityMatching");
  const roles = useTranslations("communities.roles");
  const format = useFormatter();
  const joined = format.dateTime(member.joinedAt, {
    month: "long",
    year: "numeric",
  });
  return (
    <MemberPreviewCard
      name={member.displayName ?? t("memberFallback")}
      showFullBio
      image={member.image}
      bio={member.canOpenProfile ? member.bio : null}
      profile={member.canOpenProfile ? member.profile : null}
      canOpenProfile={member.canOpenProfile}
      footer={
        member.role === "member"
          ? t("previewJoined", { date: joined })
          : t("previewRoleJoined", { role: roles(member.role), date: joined })
      }
    />
  );
}
