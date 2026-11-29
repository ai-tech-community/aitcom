"use client";

import {
  Suspense,
  use,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import { Eye, EyeOff } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { CommunityThemeCover } from "@/components/communities/theme/community-theme-cover";
import { EntryFrame, TownSquareEntryArt } from "@/components/join/entry-frame";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { getInitials } from "@/lib/avatar";
import type { AuthCommunity } from "@/lib/communities/join-auth-context";
import { cn } from "@/lib/utils";
import { resolveSpaceLabel } from "@/server/communities/space-defaults";

export const authTextLink =
  "text-foreground focus-visible:ring-ring inline-flex min-h-11 items-center rounded-sm font-medium underline underline-offset-4 focus-visible:ring-2 focus-visible:outline-none";

export const authPrimaryAction =
  "min-h-11 w-full justify-between whitespace-normal text-start";

export type AuthCommunitySource =
  | AuthCommunity
  | Promise<AuthCommunity | undefined>;

function AuthCommunityDetail({
  community,
  children,
}: {
  community?: AuthCommunitySource;
  children: (community: AuthCommunity | undefined) => ReactNode;
}) {
  return children(community instanceof Promise ? use(community) : community);
}

export function AuthCommunityText({
  community,
  fallback,
  className,
  children,
}: {
  community?: AuthCommunitySource;
  fallback: string;
  className?: string;
  children: (community: AuthCommunity) => string;
}) {
  return (
    <span className={className}>
      <Suspense fallback={fallback}>
        <AuthCommunityDetail community={community}>
          {(identity) => (identity ? children(identity) : fallback)}
        </AuthCommunityDetail>
      </Suspense>
    </span>
  );
}

export function AuthEntryTitle({
  community,
  joining,
  mode,
}: {
  community?: AuthCommunitySource;
  joining?: boolean;
  mode: "signin" | "signup";
}) {
  const t = useTranslations("redesign.join.auth");
  return (
    <AuthCommunityText
      community={community}
      fallback={t(`${mode}Title`)}
      className={community ? "block min-h-[2lh]" : undefined}
    >
      {({ name }) =>
        t(joining ? `${mode}CommunityTitle` : `${mode}ContinueTitle`, {
          community: name,
        })
      }
    </AuthCommunityText>
  );
}

function CommunityCompanionSkeleton() {
  return (
    <Skeleton
      className="hidden h-44 w-full rounded-lg lg:block"
      aria-hidden="true"
    />
  );
}

export function AuthEntry({
  title,
  description,
  children,
  community,
  communityLoading = false,
  focusTitle = false,
}: Pick<
  ComponentProps<typeof EntryFrame>,
  "title" | "description" | "children"
> & {
  community?: AuthCommunitySource;
  communityLoading?: boolean;
  focusTitle?: boolean;
}) {
  const t = useTranslations("redesign.join.auth");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focusTitle) heading.current?.focus();
  }, [focusTitle]);
  return (
    <EntryFrame
      label={t("label")}
      title={title}
      titleRef={focusTitle ? heading : undefined}
      description={description}
      alignContentTop={community instanceof Promise}
      illustrated
      illustration={
        communityLoading ? (
          <CommunityCompanionSkeleton />
        ) : community ? (
          <Suspense fallback={<CommunityCompanionSkeleton />}>
            <AuthCommunityDetail community={community}>
              {(identity) =>
                identity ? (
                  <CommunityEntryCompanion community={identity} />
                ) : (
                  <TownSquareEntryArt />
                )
              }
            </AuthCommunityDetail>
          </Suspense>
        ) : undefined
      }
    >
      {children}
    </EntryFrame>
  );
}

function CommunityEntryCompanion({ community }: { community: AuthCommunity }) {
  const t = useTranslations("redesign.join.auth");
  const facts = useTranslations("redesign.join.frontDoor");
  const profile = useTranslations("communities.profile");
  const courses = useTranslations("redesign.classroom");
  const format = useFormatter();
  const spaces = community.spaces?.map((space) =>
    space.builtinSurface === "classroom"
      ? courses("courses")
      : resolveSpaceLabel(space, profile),
  );
  const benefit =
    community.description ??
    (spaces?.length
      ? t("communitySpaces", { spaces: format.list(spaces) })
      : t("communityBenefit"));
  return (
    <aside
      data-auth-community=""
      className="border-border bg-card mx-auto mt-6 w-full max-w-[26rem] overflow-hidden rounded-lg border lg:mt-0 lg:max-w-none"
    >
      <CommunityThemeCover
        community={community}
        showName={false}
        className="h-28 rounded-none border-0 border-b sm:h-32 lg:h-44"
      />
      <div className="space-y-3 p-4 sm:p-6 lg:p-8">
        <div className="flex items-center gap-3 lg:gap-4">
          <Avatar
            aria-hidden="true"
            className="border-border size-11 shrink-0 rounded-lg border lg:size-14"
          >
            {community.logoUrl && (
              <AvatarImage src={community.logoUrl} alt="" />
            )}
            <AvatarFallback className="rounded-lg text-base font-semibold">
              {getInitials(community.name)}
            </AvatarFallback>
          </Avatar>
          <p
            dir="auto"
            className="min-w-0 text-lg leading-tight font-semibold tracking-tight wrap-break-word lg:text-2xl"
          >
            {community.name}
          </p>
        </div>
        <p
          dir="auto"
          className="text-muted-foreground line-clamp-2 text-sm leading-relaxed wrap-break-word lg:text-base"
        >
          {benefit}
        </p>
        {community.memberCount !== null && (
          <p className="border-border text-muted-foreground border-t pt-3 text-sm font-medium tabular-nums">
            {facts("members", { count: community.memberCount })}
          </p>
        )}
      </div>
    </aside>
  );
}

export function AuthEntrySkeleton({
  title,
  fields = 2,
  providers = 0,
}: {
  title: string;
  fields?: number;
  providers?: number;
}) {
  const t = useTranslations("common");
  return (
    <AuthEntry title={title}>
      <div role="status" aria-label={t("loading")} className="space-y-4">
        <Skeleton className="h-5 w-4/5" />
        {providers > 0 && (
          <div className="space-y-2">
            {Array.from({ length: providers }, (_, index) => (
              <Skeleton key={index} className="h-11 w-full" />
            ))}
            <Skeleton className="mx-auto h-5 w-8" />
          </div>
        )}
        {Array.from({ length: fields }, (_, index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-11 w-full" />
          </div>
        ))}
        <Skeleton className="h-11 w-full" />
      </div>
    </AuthEntry>
  );
}

export function AuthPasswordField(props: ComponentProps<typeof Input>) {
  const t = useTranslations("redesign.join.auth");
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        {...props}
        type={visible ? "text" : "password"}
        className={cn("h-11 pe-12", props.className)}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="absolute inset-e-0 top-0 size-11"
        aria-label={t(visible ? "hidePassword" : "showPassword")}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
      </Button>
    </div>
  );
}
