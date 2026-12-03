import type { Payload, Where } from "payload";

import { externalEventUrl } from "@/lib/events/event-source";
import { stripListingPolicy } from "@/lib/events/listing-policy";
import { PUBLICLY_LISTED_EVENT_STATUSES } from "@/lib/events/event-status";
import {
  communityEventVisibilityWhere,
  publishedEventsVisibleWhere,
} from "@/lib/events/public-event-access";
import { lexicalStructuredText } from "@/lib/lexical-text";
import { absoluteLocaleUrl } from "@/lib/metadata";
import {
  PUBLIC_API_PAGE_SIZE,
  type PublicInput,
  type PublicResult,
} from "@/lib/public-api/contract";
import type { Event } from "@/payload-types";
import { db } from "@/server/db";
import { loadEventSideWhere } from "@/server/events/event-side-where";
import { hiddenEventCommunityIds } from "@/server/events/public-event-access";
import { getPayloadClient } from "@/server/payload";

import { pageOf } from "./page";

/** The trimmed text, or null when there is none. */
function text(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
}

type PublicEvent = PublicResult<"search-events">["data"][number];

/** Only fields the public event page shows. */
function toEventSummary(event: Event, lang: string) {
  return {
    slug: event.slug,
    title: event.title,
    summary: event.summary ? text(stripListingPolicy(event.summary)) : null,
    status: event.status as PublicEvent["status"],
    type: event.type,
    format: event.format ?? null,
    date: event.date,
    endDate: text(event.endDate),
    startTime: text(event.startTime),
    endTime: text(event.endTime),
    timezone: text(event.timezone),
    location: event.location,
    city: text(event.city),
    country: text(event.country),
    priceEurCents: event.price ?? null,
    externalUrl: externalEventUrl(event),
    url: absoluteLocaleUrl(lang, `/events/${event.slug}`),
  };
}

/** Throws when the lookup fails, rather than answering with fewer events. */
async function guestEventsWhere(): Promise<Where> {
  return publishedEventsVisibleWhere(await hiddenEventCommunityIds(db, null));
}

export async function searchEvents(
  input: PublicInput<"search-events">,
): Promise<PublicResult<"search-events">> {
  const where: Where[] = [await guestEventsWhere()];
  if (input.type) where.push({ type: { equals: input.type } });
  if (input.format) where.push({ format: { equals: input.format } });
  if (input.country) where.push({ country: { like: input.country } });
  if (input.q) {
    where.push({
      or: [
        { title: { like: input.q } },
        { summary: { like: input.q } },
        { location: { like: input.q } },
      ],
    });
  }
  const payload: Payload = await getPayloadClient();
  const side = await loadEventSideWhere(payload, {
    side: input.when,
    where: [...where],
    now: new Date(),
  });
  const { docs, totalDocs } = await payload.find({
    collection: "events",
    where: { and: [...where, side] },
    sort: input.when === "past" ? ["-date", "id"] : ["date", "id"],
    locale: input.lang,
    draft: false,
    depth: 0,
    limit: PUBLIC_API_PAGE_SIZE,
    page: input.page,
  });
  return pageOf(
    docs.map((event) => toEventSummary(event, input.lang)),
    input.page,
    totalDocs,
  );
}

export async function getEvent(
  input: PublicInput<"get-event">,
): Promise<PublicResult<"get-event"> | null> {
  const visibility = communityEventVisibilityWhere(
    await hiddenEventCommunityIds(db, null),
  );
  const payload = await getPayloadClient();
  const { docs } = await payload.find({
    collection: "events",
    where: {
      and: [
        { slug: { equals: input.slug } },
        // As on the event page: cancelled and past events keep their page.
        { status: { in: [...PUBLICLY_LISTED_EVENT_STATUSES] } },
        ...(visibility ? [visibility] : []),
      ],
    },
    locale: input.lang,
    draft: false,
    depth: 0,
    limit: 1,
  });
  const event = docs[0];
  if (!event) return null;
  return {
    data: {
      ...toEventSummary(event, input.lang),
      description: stripListingPolicy(lexicalStructuredText(event.description)),
    },
  };
}
