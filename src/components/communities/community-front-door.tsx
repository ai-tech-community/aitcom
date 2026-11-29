"use client";

import { useId, type RefObject } from "react";
import {
  ArrowRight,
  ClipboardCheck,
  Clock3,
  DoorOpen,
  LockKeyhole,
  Mail,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { usePathname, useSearchParams } from "next/navigation";

import { useRequireAuth } from "@/components/auth/auth-required-dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import type { ShellDestination } from "@/components/shells/navigation";
import { Link } from "@/i18n/navigation";
import { getInitials } from "@/lib/avatar";
import { cn } from "@/lib/utils";
import {
  isContentPublic,
  isPrivateCommunity,
  isRosterPublic,
} from "@/server/communities/content-visibility";
import { HUB_SLUG } from "@/server/communities/hub";
import { viewerJoinAction } from "@/server/communities/invite-policy";
import type { RouterOutputs } from "@/trpc/react";
import { CommunityDescription } from "./community-about";
import { MEMBERS_ONLY_NEXT_STEP } from "./community-members-only";
import { JoinButton } from "./join-button";
import { CommunityPublicPreview } from "./community-public-preview";

const ICONS = {
  join: DoorOpen,
  request: ClipboardCheck,
  pending: Clock3,
  invited: Mail,
  invite_only: LockKeyhole,
  unavailable: LockKeyhole,
  member: LockKeyhole,
};

export function CommunityFrontDoor({
  community,
  memberRole,
  signedIn,
  focusAfterChange,
  publicSpaces,
  spacesPending,
}: {
  community: RouterOutputs["communities"]["getBySlug"];
  memberRole: React.ComponentProps<typeof JoinButton>["memberRole"];
  signedIn: boolean;
  focusAfterChange?: RefObject<HTMLElement | null>;
  publicSpaces: readonly ShellDestination[];
  spacesPending: boolean;
}) {
  const t = useTranslations("redesign.join.frontDoor");
  const auth = useTranslations("redesign.join.auth");
  const feed = useTranslations("communities.feed");
  const access = useTranslations("communities.membersOnly");
  const { promptAuth } = useRequireAuth();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const signIn = () =>
    promptAuth(feed("signInTitle"), {
      returnTo: search ? `${pathname}?${search}` : pathname,
    });
  const accessHeading = useId();
  const status = community.viewerMembershipStatus;
  const action = viewerJoinAction({
    joinPolicy: community.joinPolicy,
    status,
    role: memberRole,
    isHub: community.slug === HUB_SLUG,
  });
  const Icon = ICONS[action.kind];
  const description = community.description?.trim();
  const canReadContent =
    community.viewerCanReadContent && isContentPublic(community);
  const memberCount = isRosterPublic(community) ? community.memberCount : null;
  const canAct =
    action.kind === "join" ||
    action.kind === "request" ||
    action.kind === "invited";
  const accessTitle =
    community.viewerCanReadContent || action.kind === "member"
      ? t(`state.${action.kind}.title`)
      : access(
          isPrivateCommunity(community) ? "titlePrivate" : "titleMembersOnly",
        );
  const accessBody =
    action.kind === "join" && canReadContent
      ? t("publicOpenBody")
      : action.kind === "request"
        ? t("state.request.body")
        : access(MEMBERS_ONLY_NEXT_STEP[action.kind], {
            community: community.name,
          });

  return (
    <div
      data-community-front-door=""
      className={cn(
        "mx-auto mb-8 grid w-full items-start gap-y-5",
        canReadContent
          ? "max-w-[71rem] gap-x-10 sm:grid-cols-[minmax(0,1fr)_minmax(15rem,0.65fr)] sm:grid-rows-[auto_1fr] lg:gap-x-12 xl:grid-cols-[minmax(0,1fr)_21rem]"
          : "max-w-xl sm:mt-8 lg:mt-14",
      )}
    >
      <header className="min-w-0 space-y-4">
        <div className="flex items-center gap-4">
          <Avatar
            aria-hidden="true"
            className="border-border size-14 shrink-0 rounded-lg border sm:size-16"
          >
            {community.logoUrl && (
              <AvatarImage src={community.logoUrl} alt="" />
            )}
            <AvatarFallback className="rounded-lg text-lg">
              {getInitials(community.name)}
            </AvatarFallback>
          </Avatar>
          <h2
            dir="auto"
            className={cn(
              "font-community-heading min-w-0 text-3xl leading-tight font-semibold tracking-tight text-balance wrap-break-word sm:text-4xl",
              canReadContent && "xl:text-5xl",
            )}
          >
            {community.name}
          </h2>
        </div>
        {description ? (
          <div className="max-w-prose [&_[data-community-description]]:text-base [&_button]:min-h-11">
            <CommunityDescription text={description} />
          </div>
        ) : null}
      </header>
      <section
        aria-labelledby={accessHeading}
        className={cn(
          "border-border bg-card min-w-0 space-y-3 rounded-lg border p-5 sm:p-6",
          canReadContent && "sm:col-start-2 sm:row-span-2 sm:row-start-1",
        )}
      >
        <div className="flex items-start gap-3">
          <Icon
            aria-hidden="true"
            className="text-muted-foreground mt-0.5 size-5 shrink-0"
          />
          <div
            className="space-y-1.5"
            role={action.kind === "pending" ? "status" : undefined}
          >
            <h2 id={accessHeading} className="leading-tight font-semibold">
              {accessTitle}
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {accessBody}
            </p>
          </div>
        </div>
        {canAct && (
          <JoinButton
            slug={community.slug}
            name={community.name}
            joinPolicy={community.joinPolicy}
            membershipStatus={status}
            memberRole={memberRole}
            focusAfterChange={focusAfterChange}
            redesign
          />
        )}
        {action.kind === "member" && (
          <Button asChild className="min-h-11 whitespace-normal">
            <Link href={`/communities/${community.slug}/offers`}>
              {access("offers")}
              <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
        )}
        {!signedIn ? (
          canAct ? (
            <button
              type="button"
              onClick={signIn}
              className="text-foreground focus-visible:ring-ring flex min-h-11 w-fit items-center rounded-sm text-start text-sm font-medium underline underline-offset-4 outline-none focus-visible:ring-2"
            >
              {t("existingAccount")}
            </button>
          ) : (
            <Button
              type="button"
              onClick={signIn}
              variant="outline"
              className="min-h-11 whitespace-normal shadow-none"
            >
              {auth("signIn")}
            </Button>
          )
        ) : !canAct && action.kind !== "member" ? (
          <Button
            asChild
            variant="outline"
            className="min-h-11 whitespace-normal shadow-none"
          >
            <Link href="/communities">{t("browse")}</Link>
          </Button>
        ) : null}
      </section>
      <div className="min-w-0 space-y-6">
        <CommunityPublicPreview
          slug={community.slug}
          memberCount={memberCount}
          spaces={publicSpaces}
          canReadContent={canReadContent}
          spacesPending={spacesPending}
        />
      </div>
    </div>
  );
}
