import type { AppLocale } from "@/i18n/messages";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import type { Where } from "payload";
import Image from "next/image";
import { Pencil } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { getPayloadClient } from "@/server/payload";
import { notFound } from "next/navigation";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { resolvePublicHackathonPage } from "@/server/hackathon/resolve-public-hackathon";
import { EventBreadcrumb } from "@/components/events/detail/event-breadcrumb";
import { loadEventHost } from "@/server/events/event-hosts-queries";
import {
  EventCover,
  EventHeading,
} from "@/components/events/detail/event-heading";
import { EventReservationRail } from "@/components/events/detail/event-reservation-rail";
import { EventHubLinks } from "@/components/events/event-hub-links";
import { EventRecapNote } from "@/components/events/event-recap-note";
import { NvidiaGtcEnglishLinks } from "@/components/events/nvidia-gtc-english-links";
import { EventRegisterButton } from "@/components/event-register-button";
import { OrganizerAttendeesLink } from "@/components/events/organizer-attendees-link";
import { EventAttendees } from "@/components/event-attendees";
import { eventGalleryPath } from "@/components/communities/gallery/gallery-params";
import { EventGallerySection } from "@/components/events/event-gallery-section";
import { PersonalEventAgenda } from "@/components/events/personal-event-agenda";
import { EventShareRow } from "@/components/event-share-row";
import { isEmptyParagraph, type LexicalLikeNode } from "@/lib/lexical-blocks";
import { LexicalRenderer } from "@/lib/lexical";
import { localeAlternates, buildOgMeta } from "@/lib/metadata";
import { JsonLd } from "@/components/json-ld";
import { EVENT_FOCUS_LABELS, EVENT_LEVEL_LABELS } from "@/lib/event-metadata";
import type { EventFocus } from "@/lib/event-metadata";
import type { Audience, Event } from "@/payload-types";
import {
  eventSchemaDates,
  formatEventDayRange,
  formatEventTimeRange,
  upcomingEventsQueryFloor,
  upcomingFromCandidates,
} from "@/lib/event-time";
import {
  eventFormatLabel,
  eventRowKind,
} from "@/components/events/rows/event-rows";
import { getEventRowLabels } from "@/components/events/rows/get-event-row-labels";
import {
  eventDeadlineDay,
  eventDetailDay,
  eventDetailHasEnded,
  eventSummaryLine,
  type EventDetailDay,
} from "@/components/events/detail/event-detail-when";
import { EventTimeDisplay } from "@/components/event-time-display";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SectionLabel } from "@/components/ui/section-label";
import { getInitials } from "@/lib/avatar";
import { PUBLICLY_LISTED_EVENT_STATUSES } from "@/lib/events/event-status";
import { externalEventUrl } from "@/lib/events/event-source";
import { parseStoredQuestions } from "@/lib/events/registration-questions";
import {
  eventMetaDescription,
  stripListingPolicy,
} from "@/lib/events/listing-policy";
import {
  eventSeoDescription,
  eventSeoTitle,
  nvidiaNlEnglishLinks,
} from "@/lib/events/seo-event-pages";
import { stripListingPolicyLexical } from "@/server/events/listing-policy-copy";
import { lexicalToPlainText } from "@/server/challenge-engine/lexical";
import { CancelledEventBadge } from "@/components/events/cancelled-event-badge";
import { communityEventVisibilityWhere } from "@/lib/events/public-event-access";
import { db } from "@/server/db";
import { getSession } from "@/server/better-auth/server";
import { resolveEventEditHref } from "@/server/events/event-editor-access";
import {
  loadHiddenEventCommunityIds,
  viewerMaySeeEvent,
} from "@/server/events/public-event-access";
import { loadEventGallerySection } from "@/server/gallery/event-section";
import { getObjectStorage } from "@/server/media/object-storage";

export const dynamic = "force-dynamic";

async function signedOutOrMemberMaySee(
  communityId: string | null | undefined,
): Promise<boolean> {
  const session = await getSession();
  return viewerMaySeeEvent(db, communityId, session?.user?.id ?? null);
}

type MediaValue =
  | { url?: string | null; alt?: string | null }
  | number
  | null
  | undefined;

/** Related events shown; fetched with headroom for the zone-safe floor. */
const RELATED_EVENTS_SHOWN = 3;
const RELATED_EVENT_CANDIDATES = 24;

function getMedia(media: MediaValue) {
  if (media && typeof media === "object" && "url" in media && media.url) {
    return { url: media.url, alt: media.alt ?? undefined };
  }
  return null;
}

/** A recommendation should not repeat the listing already on screen. */
function listingIdentity(
  event: Pick<Event, "title" | "date" | "startTime" | "location">,
): string {
  return JSON.stringify([
    event.title.trim().toLowerCase(),
    event.date.slice(0, 10),
    event.startTime?.trim() ?? "",
    event.location.trim().toLowerCase(),
  ]);
}

function readEventDescription(value: unknown): unknown {
  if (typeof value !== "string" || !value.trimStart().startsWith("{"))
    return value;
  try {
    const parsed: unknown = JSON.parse(value);
    return parsed && typeof parsed === "object" && "root" in parsed
      ? parsed
      : value;
  } catch {
    return value;
  }
}

function buildAitRationale({
  focus,
  audience,
  aitFitScore,
}: {
  focus: string | null;
  // Display names of the event's `audiences` relationship docs (already
  // resolved by the caller — see `audience` below).
  audience: string[];
  aitFitScore: number | null;
}): string {
  const parts: string[] = [];
  const focusLabel = focus
    ? (EVENT_FOCUS_LABELS[focus as EventFocus] ?? String(focus))
    : null;

  if (focusLabel) parts.push(`${focusLabel.toLowerCase()} focus`);
  if (audience.length > 0) {
    parts.push(`relevant for ${audience.join(", ").toLowerCase()}`);
  }
  if (aitFitScore !== null && aitFitScore >= 8) parts.push("strong AIT fit");

  if (parts.length === 0) {
    return "Curated by the AIT event scout.";
  }
  const sentence = parts.join(" · ");
  return sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const locale = await getLocale();
  const payload = await getPayloadClient();
  const { docs } = await payload.find({
    collection: "events",
    where: {
      and: [
        { slug: { equals: slug } },
        // Hide un-approved submissions (pending/rejected) from public view
        { status: { in: [...PUBLICLY_LISTED_EVENT_STATUSES] } },
      ],
    },
    locale: locale as AppLocale,
    limit: 1,
    depth: 1,
  });
  const event = docs[0];
  if (!event) return {};
  if (!(await signedOutOrMemberMaySee(event.communityId))) return {};

  const [labels, tEvents] = await Promise.all([
    getEventRowLabels(),
    getTranslations("events"),
  ]);
  const summaryLine = eventSummaryLine(event, locale, labels);
  const builtDescription = eventMetaDescription(
    {
      title: event.title,
      date: event.date,
      endDate: event.endDate,
      city: event.city,
      location: event.location,
      format: event.format,
      summary: event.summary,
      description: lexicalToPlainText(event.description),
    },
    locale,
    tEvents("online"),
  );
  const description = eventSeoDescription(slug, locale) ?? builtDescription;
  const title = eventSeoTitle(slug, locale, event.title);

  return {
    title,
    description,
    ...buildOgMeta(title, description, summaryLine),
    alternates: await localeAlternates(`/events/${slug}`),
  };
}

export default async function EventDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const locale = await getLocale();
  const [tEvents, labels] = await Promise.all([
    getTranslations("events"),
    getEventRowLabels(),
  ]);

  const payload = await getPayloadClient();
  const { docs } = await payload.find({
    collection: "events",
    where: {
      and: [
        { slug: { equals: slug } },
        // Hide un-approved submissions (pending/rejected) from public view
        { status: { in: [...PUBLICLY_LISTED_EVENT_STATUSES] } },
      ],
    },
    depth: 2,
    locale: locale as AppLocale,
    limit: 1,
  });

  const event = docs[0];
  if (!event) notFound();
  if (!(await signedOutOrMemberMaySee(event.communityId))) notFound();

  const redesign = isOpenCommunitiesEnabled();
  const tr = redesign ? await getTranslations("redesign.events") : null;
  const publicSummary = event.summary ? stripListingPolicy(event.summary) : "";
  const publicDescription = event.description
    ? stripListingPolicyLexical(event.description)
    : null;
  const builtDescription = eventMetaDescription(
    {
      title: event.title,
      date: event.date,
      endDate: event.endDate,
      city: event.city,
      location: event.location,
      format: event.format,
      summary: event.summary,
      description: lexicalToPlainText(event.description),
    },
    locale,
    tEvents("online"),
  );
  const metaDescription = eventSeoDescription(slug, locale) ?? builtDescription;
  const pageTitle = eventSeoTitle(slug, locale, event.title);
  const showNvidiaEnglishLinks = nvidiaNlEnglishLinks(slug, locale) != null;

  const speakers = (event.speakers ?? []) as Array<{
    id: number;
    name: string;
    company?: string;
    bio?: string;
    photo?: { url?: string } | number;
  }>;

  const eventId = Number(event.id);
  const maxAttendees = (event.maxAttendees as number | undefined) ?? null;
  const price = (event.price as number | undefined) ?? null;
  const sourceUrl = externalEventUrl(event);
  const isExternal = sourceUrl !== null;
  // The organizer's questions, asked in the register dialog (#369).
  const registrationQuestions = isExternal
    ? []
    : parseStoredQuestions(event.registrationQuestions);
  const registrationTiming = {
    date: String(event.date),
    endDate: event.endDate ?? null,
    startTime: event.startTime ?? null,
    timezone: event.timezone ?? null,
  };
  const heroImage = getMedia(
    (event.coverImage as MediaValue) ?? (event.image as MediaValue),
  );
  const tags = Array.isArray(event.tags)
    ? event.tags
        .map((entry) =>
          typeof entry === "object" && entry && "tag" in entry
            ? entry.tag
            : null,
        )
        .filter(Boolean)
    : [];
  // events.audience is a relationship to `audiences`, populated (depth: 2
  // above) into full Audience docs. Non-populated (bare id) entries are
  // guarded out defensively rather than trusted.
  const audience = (Array.isArray(event.audience) ? event.audience : [])
    .filter(
      (entry): entry is Audience => typeof entry === "object" && entry !== null,
    )
    .map((entry) => entry.name);
  const attendanceMode =
    event.format === "online"
      ? "https://schema.org/OnlineEventAttendanceMode"
      : event.format === "hybrid"
        ? "https://schema.org/MixedEventAttendanceMode"
        : "https://schema.org/OfflineEventAttendanceMode";

  const eventDay = eventDetailDay(event, locale);
  const registrationCloses = eventDeadlineDay(
    event.registrationDeadline,
    locale,
  );
  const typeLabel = eventRowKind(event.type, labels).label;
  const formatLabel = event.format
    ? eventFormatLabel(event.format, labels)
    : null;
  const schemaDates = eventSchemaDates({
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime,
    timezone: event.timezone,
    endDate: event.endDate,
  });
  const locationParts = [event.city, event.region, event.country].filter(
    Boolean,
  );
  const locationShort =
    locationParts.length > 0 ? locationParts.join(", ") : event.location;
  const priceLabel =
    price != null && price > 0
      ? `€${(price / 100).toFixed(2)}`
      : price === 0
        ? "Free"
        : null;

  let hackathonChallenge: {
    id: number;
    rewards: {
      xpReward?: number | null;
      sponsorReward?: string | null;
      badgeReward?: string | null;
    };
  } | null = null;
  if (event.challengeId) {
    try {
      const ch = await payload.findByID({
        collection: "challenges",
        id: Number(event.challengeId),
        depth: 0,
      });
      hackathonChallenge = {
        id: Number(ch.id),
        rewards: (ch.rewards ?? {}) as {
          xpReward?: number | null;
          sponsorReward?: string | null;
          badgeReward?: string | null;
        },
      };
    } catch {
      hackathonChallenge = null;
    }
  }

  const now = new Date();
  const cancelled = event.status === "cancelled";
  const ended =
    redesign &&
    eventDetailHasEnded(
      {
        ...registrationTiming,
        endTime: event.endTime,
      },
      now,
    );
  const showWinners =
    ended && event.challengeId
      ? await resolvePublicHackathonPage(slug, locale as AppLocale).then(
          (result) => result.found && result.phase === "finalized",
        )
      : false;
  const session = await getSession();
  const [editHref, gallerySection, host] = await Promise.all([
    resolveEventEditHref(db, session?.user?.id, event),
    // Null when the event has no photos section (spec 2026-11-13, Events),
    // and when loading it failed: the rest of the event page still shows.
    loadEventGallerySection(
      { payload, db, storage: getObjectStorage },
      { event, userId: session?.user?.id ?? null },
    ).catch((error: unknown) => {
      console.error("[events] loading the event's photos failed", {
        eventId: event.id,
        error,
      });
      return null;
    }),
    redesign && event.communityId
      ? loadEventHost(db, event.communityId).catch((error: unknown) => {
          console.error("[events] loading the event host failed", {
            eventId,
            error,
          });
          return null;
        })
      : null,
  ]);
  const personalAgenda =
    session?.user?.id && event.communityId && !cancelled ? (
      <PersonalEventAgenda
        eventId={eventId}
        timezone={event.timezone}
        ended={eventDetailHasEnded(
          { ...registrationTiming, endTime: event.endTime },
          now,
        )}
      />
    ) : null;
  const gallery = gallerySection ? (
    <EventGallerySection section={gallerySection} />
  ) : null;
  const editAction = editHref ? (
    <Button
      asChild
      variant="outline"
      size="sm"
      className={redesign ? "max-sm:min-h-11" : undefined}
    >
      <Link href={editHref}>
        <Pencil aria-hidden="true" />
        {tEvents("editEvent")}
      </Link>
    </Button>
  ) : null;
  const relatedVisibility = communityEventVisibilityWhere(
    await loadHiddenEventCommunityIds(db, session?.user?.id ?? null),
  );
  const relatedOrConditions: Where[] = [{ type: { equals: event.type } }];
  if (event.focus) {
    relatedOrConditions.push({ focus: { equals: event.focus } });
  }

  const { docs: relatedCandidates } = await payload.find({
    collection: "events",
    where: {
      and: [
        { status: { equals: "published" } },
        ...(relatedVisibility ? [relatedVisibility] : []),
        // Wide floor; upcomingFromCandidates() applies each event's own
        // "today", so an event later today is never dropped.
        { date: { greater_than_equal: upcomingEventsQueryFloor(now) } },
        { id: { not_equals: event.id } },
        { or: relatedOrConditions },
      ],
    },
    sort: "date",
    locale: locale as AppLocale,
    depth: 1,
    limit: RELATED_EVENT_CANDIDATES,
  });
  const currentListing = redesign ? listingIdentity(event) : null;
  const relatedEvents = upcomingFromCandidates(
    redesign
      ? relatedCandidates.filter(
          (related) =>
            related.id !== event.id &&
            related.slug !== slug &&
            listingIdentity(related) !== currentListing,
        )
      : relatedCandidates,
    RELATED_EVENT_CANDIDATES,
    now,
  ).slice(0, RELATED_EVENTS_SHOWN);

  // Prizes for hackathons — reuse the same labels the winners page uses.
  let prizeParts: Array<{ label: string; value: string }> = [];
  if (hackathonChallenge) {
    const t = await getTranslations("hackathon");
    const r = hackathonChallenge.rewards;
    const parts: Array<{ label: string; value: string }> = [];
    if (r.xpReward)
      parts.push({ label: t("xpReward"), value: `${r.xpReward} XP` });
    if (r.badgeReward) parts.push({ label: t("badge"), value: r.badgeReward });
    if (r.sponsorReward)
      parts.push({ label: t("sponsorPrize"), value: r.sponsorReward });
    prizeParts = parts;
  }

  const aitFitScore =
    typeof event.aitFitScore === "number" ? event.aitFitScore : null;
  const showAitCallout =
    Boolean(event.curatedByAgent) || (aitFitScore !== null && aitFitScore >= 7);
  const aitRationale = showAitCallout
    ? buildAitRationale({
        focus: event.focus ?? null,
        audience,
        aitFitScore,
      })
    : null;

  const aitCallout = showAitCallout && aitRationale && (
    <div className="border-border bg-secondary/30 mt-4 space-y-2 rounded-lg border p-4">
      <div className="flex items-center gap-2 font-mono text-xs tracking-wider">
        <Badge
          variant={redesign ? "secondary" : "default"}
          className="rounded-md font-mono text-xs tracking-wider"
        >
          AIT PICK
        </Badge>
        {aitFitScore !== null && (
          <span className="text-muted-foreground">FIT {aitFitScore}/10</span>
        )}
      </div>
      <p className="text-foreground/80 text-xs leading-relaxed">
        {aitRationale}
      </p>
    </div>
  );
  const description = redesign ? readEventDescription(publicDescription) : null;
  const plainDescription =
    typeof description === "string" ? description.trim() : "";
  const descriptionText =
    plainDescription || lexicalToPlainText(description).trim();
  const descriptionNodes = (
    description as { root?: { children?: LexicalLikeNode[] } } | null
  )?.root?.children;
  const hasRichDescription =
    Array.isArray(descriptionNodes) &&
    descriptionNodes.some((node) => node && !isEmptyParagraph(node));
  const information = tr ? (
    <section aria-labelledby="event-about" className="max-w-prose space-y-4">
      <SectionLabel id="event-about" bordered={false}>
        {tEvents("sectionAbout")}
      </SectionLabel>
      {publicSummary && publicSummary.trim() !== descriptionText ? (
        <p className="text-foreground/90 text-lg leading-relaxed">
          {publicSummary}
        </p>
      ) : null}
      {hasRichDescription ? (
        <LexicalRenderer content={description} />
      ) : plainDescription ? (
        <p className="leading-7 whitespace-pre-line">{plainDescription}</p>
      ) : !publicSummary ? (
        <p className="text-muted-foreground text-sm">{tr("detailsPending")}</p>
      ) : null}
    </section>
  ) : null;
  const reservationRail = tr ? (
    <EventReservationRail
      slug={slug}
      day={eventDay}
      date={event.date}
      startTime={event.startTime ?? null}
      endTime={event.endTime ?? null}
      timezone={event.timezone ?? null}
      location={
        event.format === "online"
          ? event.location || tEvents("online")
          : event.location
      }
      region={locationShort}
      mapHref={
        event.format === "online"
          ? null
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([event.location, locationShort].filter(Boolean).join(", "))}`
      }
      price={
        price === 0
          ? tr("free")
          : price != null && price > 0
            ? new Intl.NumberFormat(locale, {
                style: "currency",
                currency: "EUR",
              }).format(price / 100)
            : null
      }
      deadline={registrationCloses}
      sourceUrl={sourceUrl}
      registration={
        <EventRegisterButton
          eventId={eventId}
          price={price}
          isExternal={isExternal}
          sourceUrl={sourceUrl}
          questions={registrationQuestions}
          timing={registrationTiming}
          cancelled={cancelled}
          ended={ended}
        />
      }
      followUp={
        ended ? (
          <>
            {event.videoUrl ? (
              <Button asChild variant="outline" className="min-h-11 w-full">
                <a href={event.videoUrl} target="_blank" rel="noreferrer">
                  {tr("watchRecording")}
                </a>
              </Button>
            ) : null}
            {gallerySection && gallerySection.total > 0 ? (
              <Button asChild variant="outline" className="min-h-11 w-full">
                <Link
                  href={eventGalleryPath(
                    gallerySection.communitySlug,
                    gallerySection.eventId,
                  )}
                >
                  {tr("viewEventPhotos")}
                </Link>
              </Button>
            ) : null}
            {showWinners ? (
              <Button asChild variant="outline" className="min-h-11 w-full">
                <Link href={`/events/${slug}/winners`}>
                  {tr("viewWinners")}
                </Link>
              </Button>
            ) : null}
            {!event.videoUrl && !gallerySection?.total && !showWinners ? (
              <Button asChild variant="outline" className="min-h-11 w-full">
                <Link href="/events">{tr("seeUpcoming")}</Link>
              </Button>
            ) : null}
          </>
        ) : null
      }
      tools={
        <>
          {hackathonChallenge ? editAction : null}
          {isExternal ? null : <OrganizerAttendeesLink eventId={eventId} />}
        </>
      }
      attendees={
        <EventAttendees
          eventId={eventId}
          maxAttendees={maxAttendees}
          isExternal={isExternal}
          compact
        />
      }
    />
  ) : null;
  const shareActions = (
    <div
      className={cn("flex flex-wrap items-center gap-2", !redesign && "mt-6")}
    >
      <EventShareRow
        slug={event.slug}
        title={pageTitle}
        actionsOnly={redesign}
      />
      {redesign && hackathonChallenge ? null : editAction}
    </div>
  );
  const detailGrid = cn(
    "grid gap-8",
    redesign
      ? "lg:grid-cols-[minmax(0,1fr)_21rem]"
      : "lg:grid-cols-[1fr_20rem]",
  );
  const detailBody = cn(
    "min-w-0 space-y-8",
    redesign && "lg:col-start-1 lg:row-start-1",
  );

  // HACKATHON: the hub layout owns the chrome (cover/title/phase/tabs + the
  // max-w container). Render ONLY the overview body — no breadcrumb, no
  // EventHero, no outer container — plus a Prizes block. Team-formation UI
  // (formerly HackathonPanel) lives in the My Team / Participants tabs now.
  if (hackathonChallenge) {
    return (
      <div className={detailGrid}>
        {reservationRail}
        <div className={detailBody}>
          {personalAgenda}
          {information}
          <EventRecapNote slug={slug} locale={locale} />
          {!redesign && publicSummary && (
            <p className="text-foreground/90 text-lg leading-relaxed">
              {publicSummary}
            </p>
          )}

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <Badge key={tag} variant="outline" className="px-3 py-1">
                  #{tag}
                </Badge>
              ))}
            </div>
          )}

          {prizeParts.length > 0 && (
            <div className="border-border bg-card space-y-3 rounded-lg border p-4">
              <SectionLabel bordered={false}>
                {tEvents("sectionPrizes")}
              </SectionLabel>
              <dl className="grid gap-3 sm:grid-cols-2">
                {prizeParts.map((part) => (
                  <div key={part.label} className="flex flex-col gap-1">
                    <dt className="text-muted-foreground font-mono text-xs tracking-wider uppercase">
                      {part.label}
                    </dt>
                    <dd className="text-sm font-medium">{part.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {Boolean(
            event.focus ??
            event.level ??
            (!ended && event.videoUrl ? event.videoUrl : null) ??
            (audience.length > 0 ||
              (!redesign && locationParts.length > 0) ||
              null),
          ) && (
            <div className="border-border grid gap-4 rounded-lg border p-4 text-sm sm:grid-cols-2">
              {event.focus && (
                <DetailRow
                  label="Focus"
                  value={EVENT_FOCUS_LABELS[event.focus] ?? event.focus}
                />
              )}
              {event.level && (
                <DetailRow
                  label="Level"
                  value={EVENT_LEVEL_LABELS[event.level] ?? event.level}
                />
              )}
              {audience.length > 0 && (
                <DetailRow label="Audience" value={audience.join(", ")} />
              )}
              {!redesign && locationParts.length > 0 && (
                <DetailRow label="Region" value={locationShort} />
              )}
              {!ended && event.videoUrl && (
                <DetailRow
                  label="Video"
                  value={
                    <a
                      href={event.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-4"
                    >
                      Watch video
                    </a>
                  }
                />
              )}
            </div>
          )}

          {!redesign && publicDescription != null ? (
            <div className="border-border border-t pt-8">
              <SectionLabel>{tEvents("sectionAbout")}</SectionLabel>
              <div className="mt-4">
                <LexicalRenderer content={publicDescription} />
              </div>
            </div>
          ) : null}

          {speakers.length > 0 && (
            <div className="border-border border-t pt-8">
              <SectionLabel>{tEvents("sectionSpeakers")}</SectionLabel>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {speakers.map((speaker) => {
                  const photoUrl =
                    speaker.photo && typeof speaker.photo === "object"
                      ? speaker.photo.url
                      : undefined;
                  return (
                    <div
                      key={speaker.id}
                      className="border-border flex items-start gap-3 rounded-lg border p-4"
                    >
                      <Avatar size="lg" className="shrink-0">
                        {photoUrl ? (
                          <AvatarImage
                            src={photoUrl}
                            alt={speaker.name}
                            className="object-cover"
                          />
                        ) : null}
                        <AvatarFallback className="bg-secondary font-mono text-xs">
                          {getInitials(speaker.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {speaker.name}
                        </div>
                        {speaker.company && (
                          <div className="text-muted-foreground truncate font-mono text-xs">
                            {speaker.company}
                          </div>
                        )}
                        {speaker.bio && (
                          <p className="text-muted-foreground mt-2 line-clamp-3 text-sm leading-relaxed">
                            {speaker.bio}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {redesign ? shareActions : null}
          {gallery}

          {!redesign ? (
            <div className="border-border border-t pt-8">
              <SectionLabel>{tEvents("attendees")}</SectionLabel>
              <div className="mt-4">
                <EventAttendees
                  eventId={eventId}
                  maxAttendees={maxAttendees}
                  isExternal={isExternal}
                />
              </div>
            </div>
          ) : null}
        </div>

        {!redesign ? (
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="border-border bg-card space-y-4 rounded-lg border p-5">
              <div className="space-y-1">
                <time
                  dateTime={eventDay.dateTime ?? undefined}
                  className="text-muted-foreground block font-mono text-xs tracking-wider uppercase tabular-nums"
                >
                  {eventDay.label}
                </time>
                <EventTimeDisplay
                  date={event.date}
                  startTime={event.startTime ?? null}
                  endTime={event.endTime ?? null}
                  timezone={event.timezone ?? null}
                />
                {registrationCloses ? (
                  <p className="text-muted-foreground font-mono text-xs tracking-wider">
                    {tEvents("registrationCloses", {
                      date: registrationCloses,
                    })}
                  </p>
                ) : null}
              </div>

              <div className="border-border border-t pt-4 text-sm">
                <div className="text-muted-foreground font-mono text-xs tracking-wider uppercase">
                  Location
                </div>
                <div className="mt-1">{event.location}</div>
                {locationParts.length > 0 &&
                  locationShort !== event.location && (
                    <div className="text-muted-foreground mt-0.5 text-xs">
                      {locationShort}
                    </div>
                  )}
                {event.format !== "online" && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      [event.location, locationShort]
                        .filter(Boolean)
                        .join(", "),
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-muted-foreground hover:text-foreground mt-2 inline-block font-mono text-xs tracking-wider underline underline-offset-4"
                  >
                    View on map ↗
                  </a>
                )}
              </div>

              {(event.format ?? priceLabel) && (
                <div className="border-border flex flex-wrap gap-2 border-t pt-4">
                  {event.format && (
                    <Badge
                      variant="outline"
                      className="rounded-md font-mono text-xs tracking-wider"
                    >
                      {formatLabel}
                    </Badge>
                  )}
                  {priceLabel && (
                    <Badge
                      variant="outline"
                      className="rounded-md font-mono text-xs tracking-wider"
                    >
                      {priceLabel}
                    </Badge>
                  )}
                </div>
              )}

              <div className="border-border border-t pt-4">
                <EventRegisterButton
                  eventId={eventId}
                  price={price}
                  isExternal={isExternal}
                  sourceUrl={sourceUrl}
                  questions={registrationQuestions}
                  timing={registrationTiming}
                />
              </div>

              {editAction}
              {isExternal ? null : <OrganizerAttendeesLink eventId={eventId} />}

              {isExternal && sourceUrl && (
                <div className="text-muted-foreground border-border border-t pt-4 font-mono text-xs tracking-wider">
                  SOURCE ·{" "}
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4"
                  >
                    Original event ↗
                  </a>
                </div>
              )}
            </div>
          </aside>
        ) : null}
        <div className="lg:col-span-2">
          <EventHubLinks />
          {showNvidiaEnglishLinks ? <NvidiaGtcEnglishLinks /> : null}
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        redesign ? undefined : "mx-auto max-w-6xl px-6 py-10 sm:px-12 sm:py-16"
      }
    >
      <JsonLd
        data={{
          "@type": "Event",
          name: pageTitle,
          description: metaDescription,
          ...schemaDates,
          location: {
            "@type": "Place",
            name: event.location,
            ...(event.city || event.region || event.country
              ? {
                  address: {
                    "@type": "PostalAddress",
                    addressLocality: event.city ?? undefined,
                    addressRegion: event.region ?? undefined,
                    addressCountry: event.country ?? undefined,
                  },
                }
              : {}),
          },
          ...(heroImage?.url ? { image: heroImage.url } : {}),
          ...(event.videoUrl ? { video: event.videoUrl } : {}),
          ...(event.sourceUrl ? { url: event.sourceUrl } : {}),
          eventStatus:
            event.status === "cancelled"
              ? "https://schema.org/EventCancelled"
              : "https://schema.org/EventScheduled",
          eventAttendanceMode: attendanceMode,
          organizer: {
            "@type": "Organization",
            name: "AIT Community",
            url: "https://aitcommunity.org",
          },
          ...(price != null
            ? {
                offers: {
                  "@type": "Offer",
                  price: (price / 100).toFixed(2),
                  priceCurrency: "EUR",
                  availability: "https://schema.org/InStock",
                },
              }
            : {}),
        }}
      />

      {tr ? (
        <EventBreadcrumb community={host} title={pageTitle} />
      ) : (
        <nav className="mb-6 flex items-center gap-2 font-mono text-xs tracking-wider">
          <Link
            href="/events"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            / EVENTS
          </Link>
          <span className="text-muted-foreground">/</span>
          <span className="text-foreground/80 truncate">{pageTitle}</span>
        </nav>
      )}

      {tr ? (
        <EventHeading
          title={pageTitle}
          labels={
            <>
              {event.status === "cancelled" ? (
                <CancelledEventBadge label={tEvents("cancelledLabel")} />
              ) : null}
              <Badge variant="secondary">{typeLabel}</Badge>
              {formatLabel ? (
                <Badge variant="outline">{formatLabel}</Badge>
              ) : null}
              {typeof event.aitFitScore === "number" ? (
                <Badge variant="outline">AIT {event.aitFitScore}/10</Badge>
              ) : null}
            </>
          }
          facts={
            host ? <span>{tr("hostedBy", { host: host.name })}</span> : null
          }
        />
      ) : (
        <EventHero
          title={pageTitle}
          heroImageUrl={heroImage?.url ?? null}
          heroImageAlt={heroImage?.alt ?? pageTitle}
          typeLabel={typeLabel}
          formatLabel={formatLabel}
          day={eventDay}
          timeLabel={formatEventTimeRange({
            date: event.date,
            startTime: event.startTime,
            endTime: event.endTime,
            timezone: event.timezone,
          })}
          location={event.location}
          aitFitScore={
            typeof event.aitFitScore === "number" ? event.aitFitScore : null
          }
          cancelledLabel={
            event.status === "cancelled" ? tEvents("cancelledLabel") : null
          }
        />
      )}

      {!redesign ? shareActions : null}

      <div className={cn(detailGrid, redesign ? "mt-5 sm:mt-6" : "mt-8")}>
        {reservationRail}
        <div className={detailBody}>
          {redesign && heroImage ? (
            <EventCover url={heroImage.url} alt={heroImage.alt ?? pageTitle} />
          ) : null}
          {personalAgenda}
          {information}
          <EventRecapNote slug={slug} locale={locale} />
          {!redesign && publicSummary && (
            <p className="text-foreground/90 text-lg leading-relaxed">
              {publicSummary}
            </p>
          )}

          {tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <Badge key={tag} variant="outline" className="px-3 py-1">
                  #{tag}
                </Badge>
              ))}
            </div>
          )}

          {Boolean(
            event.focus ??
            event.level ??
            (!ended && event.videoUrl ? event.videoUrl : null) ??
            (audience.length > 0 ||
              (!redesign && locationParts.length > 0) ||
              null),
          ) && (
            <div className="border-border grid gap-4 rounded-lg border p-4 text-sm sm:grid-cols-2">
              {event.focus && (
                <DetailRow
                  label="Focus"
                  value={EVENT_FOCUS_LABELS[event.focus] ?? event.focus}
                />
              )}
              {event.level && (
                <DetailRow
                  label="Level"
                  value={EVENT_LEVEL_LABELS[event.level] ?? event.level}
                />
              )}
              {audience.length > 0 && (
                <DetailRow label="Audience" value={audience.join(", ")} />
              )}
              {!redesign && locationParts.length > 0 && (
                <DetailRow label="Region" value={locationShort} />
              )}
              {!ended && event.videoUrl && (
                <DetailRow
                  label="Video"
                  value={
                    <a
                      href={event.videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-4"
                    >
                      Watch video
                    </a>
                  }
                />
              )}
            </div>
          )}

          {!redesign && publicDescription != null ? (
            <div className="border-border border-t pt-8">
              <SectionLabel>{tEvents("sectionAbout")}</SectionLabel>
              <div className="mt-4">
                <LexicalRenderer content={publicDescription} />
              </div>
            </div>
          ) : null}

          {speakers.length > 0 && (
            <div className="border-border border-t pt-8">
              <SectionLabel>{tEvents("sectionSpeakers")}</SectionLabel>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {speakers.map((speaker) => {
                  const photoUrl =
                    speaker.photo && typeof speaker.photo === "object"
                      ? speaker.photo.url
                      : undefined;
                  return (
                    <div
                      key={speaker.id}
                      className="border-border flex items-start gap-3 rounded-lg border p-4"
                    >
                      <Avatar size="lg" className="shrink-0">
                        {photoUrl ? (
                          <AvatarImage
                            src={photoUrl}
                            alt={speaker.name}
                            className="object-cover"
                          />
                        ) : null}
                        <AvatarFallback className="bg-secondary font-mono text-xs">
                          {getInitials(speaker.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {speaker.name}
                        </div>
                        {speaker.company && (
                          <div className="text-muted-foreground truncate font-mono text-xs">
                            {speaker.company}
                          </div>
                        )}
                        {speaker.bio && (
                          <p className="text-muted-foreground mt-2 line-clamp-3 text-sm leading-relaxed">
                            {speaker.bio}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {redesign ? shareActions : null}
          {gallery}

          {!redesign ? (
            <div className="border-border border-t pt-8">
              <SectionLabel>{tEvents("attendees")}</SectionLabel>
              <div className="mt-4">
                <EventAttendees
                  eventId={eventId}
                  maxAttendees={maxAttendees}
                  isExternal={isExternal}
                />
              </div>
            </div>
          ) : null}

          {redesign ? aitCallout : null}

          {relatedEvents.length > 0 && (
            <div className="border-border border-t pt-8">
              <SectionLabel>{tEvents("sectionRelated")}</SectionLabel>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {relatedEvents.map((related) => {
                  const relMedia = getMedia(
                    (related.coverImage as MediaValue) ??
                      (related.image as MediaValue),
                  );
                  return (
                    <Link
                      key={related.id}
                      href={`/events/${related.slug}`}
                      className="group border-border hover:bg-secondary/40 overflow-hidden rounded-lg border transition-colors"
                    >
                      {relMedia?.url && (
                        <div className="border-border overflow-hidden border-b">
                          <Image
                            src={relMedia.url}
                            alt={related.title}
                            width={400}
                            height={200}
                            className="h-32 w-full object-cover transition-transform group-hover:scale-[1.02]"
                          />
                        </div>
                      )}
                      <div className="space-y-2 p-3">
                        <div className="text-muted-foreground font-mono text-xs tracking-wider uppercase tabular-nums">
                          <time dateTime={related.date.slice(0, 10)}>
                            {formatEventDayRange(
                              related.date,
                              related.endDate,
                              locale,
                            )}
                          </time>
                          {" · "}
                          {eventRowKind(related.type, labels).label}
                        </div>
                        <div className="line-clamp-2 text-sm leading-tight font-semibold">
                          {related.title}
                        </div>
                        <div className="text-muted-foreground line-clamp-1 text-xs">
                          {related.location}
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {!redesign ? (
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="border-border bg-card space-y-4 rounded-lg border p-5">
              <div className="space-y-1">
                <time
                  dateTime={eventDay.dateTime ?? undefined}
                  className="text-muted-foreground block font-mono text-xs tracking-wider uppercase tabular-nums"
                >
                  {eventDay.label}
                </time>
                <EventTimeDisplay
                  date={event.date}
                  startTime={event.startTime ?? null}
                  endTime={event.endTime ?? null}
                  timezone={event.timezone ?? null}
                />
                {registrationCloses ? (
                  <p className="text-muted-foreground font-mono text-xs tracking-wider">
                    {tEvents("registrationCloses", {
                      date: registrationCloses,
                    })}
                  </p>
                ) : null}
              </div>

              <div className="border-border border-t pt-4 text-sm">
                <div className="text-muted-foreground font-mono text-xs tracking-wider uppercase">
                  Location
                </div>
                <div className="mt-1">{event.location}</div>
                {locationParts.length > 0 &&
                  locationShort !== event.location && (
                    <div className="text-muted-foreground mt-0.5 text-xs">
                      {locationShort}
                    </div>
                  )}
                {event.format !== "online" && (
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                      [event.location, locationShort]
                        .filter(Boolean)
                        .join(", "),
                    )}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-muted-foreground hover:text-foreground mt-2 inline-block font-mono text-xs tracking-wider underline underline-offset-4"
                  >
                    View on map ↗
                  </a>
                )}
              </div>

              {(event.format ?? priceLabel) && (
                <div className="border-border flex flex-wrap gap-2 border-t pt-4">
                  {event.format && (
                    <Badge
                      variant="outline"
                      className="rounded-md font-mono text-xs tracking-wider"
                    >
                      {formatLabel}
                    </Badge>
                  )}
                  {priceLabel && (
                    <Badge
                      variant="outline"
                      className="rounded-md font-mono text-xs tracking-wider"
                    >
                      {priceLabel}
                    </Badge>
                  )}
                </div>
              )}

              <div className="border-border border-t pt-4">
                <EventRegisterButton
                  eventId={eventId}
                  price={price}
                  isExternal={isExternal}
                  sourceUrl={sourceUrl}
                  questions={registrationQuestions}
                  timing={registrationTiming}
                />
              </div>

              {isExternal ? null : <OrganizerAttendeesLink eventId={eventId} />}

              {isExternal && sourceUrl && (
                <div className="text-muted-foreground border-border border-t pt-4 font-mono text-xs tracking-wider">
                  SOURCE ·{" "}
                  <a
                    href={sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="underline underline-offset-4"
                  >
                    Original event ↗
                  </a>
                </div>
              )}
            </div>

            {aitCallout}
          </aside>
        ) : null}
      </div>
      <EventHubLinks />
      {showNvidiaEnglishLinks ? <NvidiaGtcEnglishLinks /> : null}
    </div>
  );
}

function EventHero({
  title,
  heroImageUrl,
  heroImageAlt,
  typeLabel,
  formatLabel,
  day,
  timeLabel,
  location,
  aitFitScore,
  cancelledLabel,
}: {
  title: string;
  heroImageUrl: string | null;
  heroImageAlt: string;
  typeLabel: string;
  formatLabel: string | null;
  day: EventDetailDay;
  timeLabel: string | null;
  location: string;
  aitFitScore: number | null;
  cancelledLabel: string | null;
}) {
  return (
    <div className="border-border bg-secondary/30 relative overflow-hidden rounded-2xl border">
      <div className="relative h-64 w-full sm:h-80">
        {heroImageUrl ? (
          <Image
            src={heroImageUrl}
            alt={heroImageAlt}
            fill
            priority
            className="object-cover"
            sizes="(min-width: 1024px) 1024px, 100vw"
          />
        ) : (
          <div className="from-foreground/10 via-foreground/5 absolute inset-0 bg-linear-to-br to-transparent" />
        )}
        <div className="absolute inset-0 bg-linear-to-t from-black/95 via-black/70 to-black/30" />
      </div>

      <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8">
        <div className="flex flex-wrap items-end gap-4 sm:gap-6">
          <time
            dateTime={day.dateTime ?? undefined}
            className={
              day.endDateTime
                ? "bg-background/95 text-foreground flex h-16 min-w-16 items-center justify-center rounded-lg px-3 text-center shadow-lg sm:h-20"
                : "bg-background/95 text-foreground flex h-16 w-16 flex-col items-center justify-center rounded-lg text-center shadow-lg sm:h-20 sm:w-20"
            }
          >
            {day.endDateTime ? (
              <span className="font-mono text-xs tracking-wider uppercase tabular-nums">
                {day.label}
              </span>
            ) : (
              <>
                <span className="font-mono text-xs tracking-wider uppercase sm:text-xs">
                  {day.month}
                </span>
                <span className="text-2xl leading-none font-semibold tabular-nums sm:text-3xl">
                  {day.day}
                </span>
                <span className="text-muted-foreground font-mono text-xs tracking-wider tabular-nums sm:text-xs">
                  {day.year}
                </span>
              </>
            )}
          </time>

          <div className="min-w-0 flex-1">
            {cancelledLabel ? (
              <div className="mb-2">
                <CancelledEventBadge label={cancelledLabel} />
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs tracking-wider text-white/80 uppercase sm:text-xs">
              <span>{typeLabel}</span>
              {formatLabel && (
                <>
                  <span>·</span>
                  <span>{formatLabel}</span>
                </>
              )}
              {timeLabel && (
                <>
                  <span>·</span>
                  <span>{timeLabel}</span>
                </>
              )}
              {aitFitScore !== null && (
                <>
                  <span>·</span>
                  <span className="bg-foreground text-background rounded px-1.5 py-0.5">
                    AIT {aitFitScore}/10
                  </span>
                </>
              )}
            </div>
            <h1 className="mt-2 text-2xl leading-tight font-semibold tracking-tight text-white sm:text-4xl">
              {title}
            </h1>
            <div className="mt-1 font-mono text-xs tracking-wider text-white/80 sm:text-xs">
              {location}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-muted-foreground font-mono text-xs tracking-wider uppercase">
        {label}
      </span>
      <span>{value}</span>
    </div>
  );
}
