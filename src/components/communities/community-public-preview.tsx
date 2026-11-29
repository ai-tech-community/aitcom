"use client";

import Image from "next/image";
import { ArrowUpRight, LockKeyhole } from "lucide-react";
import { useId } from "react";
import { useTranslations } from "next-intl";

import type { ShellDestination } from "@/components/shells/navigation";
import { SectionLabel } from "@/components/ui/section-label";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { upcomingEvents } from "@/lib/event-time";
import {
  isStackShown,
  shouldRenderStack,
} from "@/server/communities/member-stack";
import { api } from "@/trpc/react";

import { CommunityUpcomingEvents } from "./feed/community-upcoming-events";
import { useGalleryItemLabel } from "./gallery/gallery-item-text";
import { MemberStackView } from "./member-stack";

const rowLink =
  "focus-visible:ring-ring flex min-h-11 items-center justify-between gap-3 rounded-sm py-2 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-2";

export function CommunityPublicPreview({
  slug,
  memberCount,
  spaces,
  canReadContent,
  spacesPending,
}: {
  slug: string;
  memberCount: number | null;
  spaces: readonly ShellDestination[];
  canReadContent: boolean;
  spacesPending: boolean;
}) {
  const t = useTranslations("redesign.join.frontDoor");
  const galleryLabel = useGalleryItemLabel();
  const previewHeading = useId();
  const base = `/communities/${slug}`;
  const visibleSpaces = canReadContent ? spaces : [];
  const hasSpace = (space: string) =>
    visibleSpaces.some(({ href }) => href === `${base}/${space}`);
  const hasForum = hasSpace("forum");
  const hasGallery = hasSpace("gallery");
  const hasEvents = hasSpace("events");
  const events = api.events.getCommunityEvents.useQuery(
    { communitySlug: slug },
    { enabled: hasEvents },
  );
  const discussions = api.forum.getThreads.useQuery(
    { communitySlug: slug, sort: "newest" },
    { enabled: hasForum },
  );
  const gallery = api.gallery.list.useQuery(
    { slug, mediaType: "photo", limit: 8 },
    { enabled: hasGallery },
  );

  const upcoming =
    hasEvents && !events.isError ? upcomingEvents(events.data ?? []) : [];
  const threads =
    hasForum && !discussions.isError
      ? [...(discussions.data?.threads ?? [])]
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
          .slice(0, 3)
      : [];
  // A signed-in outsider can also see their own restricted uploads on the wall.
  const photos =
    hasGallery && !gallery.isError
      ? (gallery.data?.items ?? [])
          .filter(
            ({ visibility, hidden }) => visibility === "public" && !hidden,
          )
          .slice(0, 3)
      : [];
  const hasPreview = photos.length > 0 || threads.length > 0;
  const previewPending =
    canReadContent &&
    (spacesPending ||
      (hasForum && discussions.isLoading) ||
      (hasGallery && gallery.isLoading) ||
      (hasEvents && events.isLoading));

  return (
    <>
      <CommunityPublicAbout
        slug={slug}
        memberCount={memberCount}
        hasCourses={hasSpace("classroom")}
        eventCount={upcoming.length}
        spaceCount={visibleSpaces.length}
      />
      {upcoming.length > 0 && (
        <CommunityUpcomingEvents
          slug={slug}
          events={upcoming}
          className="[&_[data-slot=more-link]]:min-h-11"
        />
      )}
      {hasPreview ? (
        <section aria-labelledby={previewHeading} className="space-y-3">
          <SectionLabel id={previewHeading}>{t("publicPreview")}</SectionLabel>
          {photos.length > 0 && (
            <ul aria-label={t("galleryPreview")} className="flex gap-2">
              {photos.map((photo) => (
                <li key={photo.id} className="w-1/3 max-w-44 min-w-0">
                  <Link
                    href={`${base}/gallery?item=${photo.id}`}
                    aria-label={galleryLabel(photo)}
                    className="focus-visible:ring-ring bg-muted relative block aspect-[4/3] min-h-11 overflow-hidden rounded-md outline-none focus-visible:ring-2"
                  >
                    <Image
                      src={photo.thumbnailUrl}
                      alt=""
                      fill
                      unoptimized
                      sizes="176px"
                      className="object-cover"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {threads.length > 0 && (
            <ul
              aria-label={t("discussions")}
              className="divide-border divide-y"
            >
              {threads.map((thread) => (
                <li key={thread.id}>
                  <Link
                    href={`${base}/forum/${thread.slug}`}
                    className={rowLink}
                  >
                    <span dir="auto" className="min-w-0 wrap-break-word">
                      {thread.title}
                    </span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="text-muted-foreground size-4 shrink-0"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : previewPending ? (
        <Skeleton className="h-16 w-full" aria-hidden="true" />
      ) : upcoming.length > 0 ? null : visibleSpaces.length > 0 ? (
        <section aria-labelledby={previewHeading}>
          <SectionLabel id={previewHeading}>{t("exploreSpaces")}</SectionLabel>
          <ul className="flex flex-wrap gap-x-4">
            {visibleSpaces.map(({ href, label, icon: Icon }) => (
              <li key={href} className="min-w-0">
                <Link href={href} className={rowLink}>
                  {Icon && (
                    <Icon
                      aria-hidden="true"
                      className="text-muted-foreground size-4 shrink-0"
                    />
                  )}
                  <span dir="auto" className="min-w-0 wrap-break-word">
                    {label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="border-border text-muted-foreground flex items-start gap-2 border-t pt-3 text-sm leading-relaxed">
          <LockKeyhole aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {t("memberFeed")}
        </p>
      )}
    </>
  );
}

function CommunityPublicAbout({
  slug,
  memberCount,
  hasCourses,
  eventCount,
  spaceCount,
}: {
  slug: string;
  memberCount: number | null;
  hasCourses: boolean;
  eventCount: number;
  spaceCount: number;
}) {
  const t = useTranslations("redesign.join.frontDoor");
  const aboutHeading = useId();
  const hasPublicMembers = memberCount !== null && memberCount > 0;
  const courses = api.classrooms.list.useQuery(
    { communitySlug: slug },
    { enabled: hasCourses },
  );
  const stack = api.communities.getMemberStack.useQuery(
    { slug },
    { enabled: shouldRenderStack(memberCount ?? 0) },
  );

  const memberStack =
    hasPublicMembers &&
    !stack.isError &&
    stack.data &&
    isStackShown(stack.data.faces, stack.data.total)
      ? stack.data
      : null;
  const courseCatalog =
    hasCourses && !courses.isError ? courses.data : undefined;
  const courseCount =
    courseCatalog?.filter(
      (course) => course.status === "published" && course.isPublic,
    ).length ?? 0;
  const facts = [
    eventCount ? t("events", { count: eventCount }) : null,
    courseCount > 0 && courseCatalog?.length === 50
      ? t("coursesAtLeast", { count: courseCount })
      : courseCount
        ? t("courses", { count: courseCount })
        : null,
    spaceCount ? t("spaces", { count: spaceCount }) : null,
  ].filter(Boolean);

  if (!hasPublicMembers && !facts.length) return null;
  return (
    <section aria-labelledby={aboutHeading} className="space-y-3">
      <SectionLabel id={aboutHeading}>{t("about")}</SectionLabel>
      {hasPublicMembers &&
        (memberStack ? (
          <MemberStackView
            faces={memberStack.faces}
            total={memberStack.total}
            showMemberCount
          />
        ) : (
          <p className="text-muted-foreground text-sm">
            {t("members", { count: memberCount })}
          </p>
        ))}
      {facts.length > 0 && (
        <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {facts.map((fact) => (
            <li key={fact}>{fact}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
