import { eventMatchingAgendaProcedures } from "./event-matching-agenda";
import { REGISTRATION_PROVIDERS } from "@/lib/events/registration-source";
import { createSourceToken } from "@/server/events/registration-source-token";
import { resolveRegistrationAttribution } from "@/server/events/registration-attribution";
import { z } from "zod";
import { eq, and, isNull, sql, asc, ilike, inArray, or } from "drizzle-orm";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "@/server/api/trpc";
import {
  eventRegistrations,
  memberProfiles,
  user,
  communities,
  communityMemberships,
  communityLumaIntegrations,
  notifications,
} from "@/server/db/schema";
import { decryptApiKey } from "@/server/luma/crypto";
import { getCalendarEvents } from "@/server/luma/client";
import { getCached, setCached } from "@/server/luma/cache";
import { normalizeLumaEvent } from "@/server/luma/normalize";
import type { NormalizedEvent } from "@/server/luma/normalize";
import { awardXp, XP_AMOUNTS } from "@/lib/gamification";
import { getPayloadClient } from "@/server/payload";
import { logActivity } from "@/server/agent/activity";
import {
  sendRegistrationConfirmation,
  sendCancellationConfirmation,
  sendWaitlistPromotion,
} from "@/server/email";
import { getMollie } from "@/server/mollie";
import { env } from "@/env";
import { TRPCError } from "@trpc/server";
import {
  plainTextToLexical,
  lexicalToPlainText,
} from "@/server/challenge-engine/lexical";
import {
  eventCreateSchema,
  eventUpsertSchema,
  normalizeOptionalString,
  buildEventPayloadData,
} from "./event-upsert-data";
import { viewerMaySeeEvent } from "@/server/events/public-event-access";
import { resolveAudienceIds } from "./audience-resolve";
import { runEventImport } from "@/server/events/import-from-url";
import { checkEventImportRateLimit } from "@/server/events/import-rate-limit";
import { DEFAULT_EVENT_TIMEZONE, isValidTimeZone } from "@/lib/event-time";
import type { Audience } from "@/payload-types";
import {
  corpusDateWindow,
  expandAudiences,
  fetchCorpus,
  toWireConflict,
} from "@/server/events/conflicts/corpus";
import { resolveExcludeEventId } from "@/server/events/conflicts/exclude-ownership";
import {
  evaluateConflict,
  CONFLICT_GRADE_ORDER,
  type ConflictCandidate,
} from "@/server/events/conflicts/rule";
import { suggestSlots } from "@/server/events/conflicts/suggest";
import { assertEventCancellable } from "@/server/events/cancel-guard";
import { loadEventEmailData } from "@/server/events/event-email-data";
import { toRegistrationCalendarInvite } from "@/server/events/registration-invite";
import { externalEventUrl } from "@/lib/events/event-source";
import { rememberEventAiFromEdit } from "@/server/events/event-ai";
import {
  repairEventEncoding,
  stripListingPolicy,
} from "@/lib/events/listing-policy";
import { escapeLike } from "@/server/db/escape-like";
import { personNameSchema } from "@/lib/person-name";
import {
  ANSWERS_INVALID,
  answersInputSchema,
  canChangeAnswers,
  parseStoredQuestions,
  validateAnswers,
} from "@/lib/events/registration-questions";
import { ensureAccountNames } from "@/server/events/registration-names";
import type { db as Db } from "@/server/db";
import { canViewEventAttendees } from "@/server/events/attendee-access";
import {
  readAttendeesForOrganizer,
  resolveOrganizerEvent,
} from "@/server/events/organizer-attendees";
import { checkInTransition } from "@/server/events/check-in";
import { evaluateBadges } from "@/server/badges/engine";
import { isFirstCheckIn } from "@/server/events/first-check-in";
import { findResourceOffer, startCheckout } from "@/server/payments/checkout";
import { paymentCommands, paymentOrders } from "@/server/db/schema";
import { paymentsEnabled } from "@/server/payments/access";
import {
  canSeeEventOrganizers,
  canSetEventOrganizer,
  isEligibleOrganizer,
} from "@/server/events/event-organizer";

/**
 * One row of a community's event list: the shared normalized shape plus the
 * city and country a native event knows (a live Luma row only has its
 * `location` text), so the list can say where it happens the same way every
 * other event list does.
 */
type CommunityListedEvent = NormalizedEvent & {
  city?: string | null;
  country?: string | null;
};

async function getEvent(eventId: number) {
  const payload = await getPayloadClient();
  return payload.findByID({ collection: "events", id: eventId });
}

/** False when the event is missing or its community is hidden from this viewer. */
async function viewerMaySeeEventById(
  db: typeof Db,
  eventId: number,
  userId: string | null,
): Promise<boolean> {
  try {
    const event = await getEvent(eventId);
    return viewerMaySeeEvent(db, event.communityId ?? null, userId);
  } catch {
    return false;
  }
}

function getAppUrl(): string {
  return env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

/**
 * An event that belongs to a live community, with the viewer's membership
 * there. NOT_FOUND for a missing event, one outside a community, or a
 * deleted community.
 */
async function loadCommunityEventForOrganizer(
  db: typeof Db,
  eventId: number,
  viewerId: string,
) {
  const payload = await getPayloadClient();
  const event = await payload.findByID({
    collection: "events",
    id: eventId,
    depth: 0,
    disableErrors: true,
  });
  if (!event?.communityId) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Event not found" });
  }
  const community = await db.query.communities.findFirst({
    where: and(
      eq(communities.id, event.communityId),
      isNull(communities.deletedAt),
    ),
    columns: { id: true, name: true, slug: true },
  });
  if (!community) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Event not found" });
  }
  const membership = await db.query.communityMemberships.findFirst({
    where: and(
      eq(communityMemberships.communityId, community.id),
      eq(communityMemberships.userId, viewerId),
    ),
    columns: { role: true, status: true },
  });
  return { payload, event, community, membership: membership ?? null };
}

/** A member's name as the community shows it. */
function memberName(row: {
  displayName: string | null;
  name: string | null;
}): string {
  return row.displayName ?? row.name ?? "Member";
}

export const eventsRouter = createTRPCRouter({
  ...eventMatchingAgendaProcedures,
  register: protectedProcedure
    .input(
      z.object({
        eventId: z.number(),
        // Given when the account has no first/last name yet (ADR-0038).
        firstName: personNameSchema.optional(),
        lastName: personNameSchema.optional(),
        // Answers to the event's registration questions (#369).
        answers: answersInputSchema.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const event = await getEvent(input.eventId);
      if (
        !(await viewerMaySeeEvent(ctx.db, event.communityId ?? null, userId))
      ) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Event not found" });
      }

      const existing = await ctx.db
        .select()
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, input.eventId),
            eq(eventRegistrations.userId, userId),
            sql`${eventRegistrations.status} NOT IN ('cancelled', 'payment_failed')`,
          ),
        )
        .limit(1);

      if (existing.length > 0) {
        let checkoutUrl: string | null = null;
        const registration = existing[0]!;
        if (
          paymentsEnabled() &&
          registration.status === "pending_payment" &&
          z.string().uuid().safeParse(registration.paymentId).success
        ) {
          const [order] = await ctx.db
            .select()
            .from(paymentOrders)
            .where(
              and(
                eq(paymentOrders.id, registration.paymentId!),
                eq(paymentOrders.buyerId, userId),
              ),
            );
          checkoutUrl = order?.status === "pending" ? order.checkoutUrl : null;
          if (
            order?.status === "pending" &&
            !checkoutUrl &&
            order.reservationUntil &&
            order.reservationUntil > new Date()
          ) {
            checkoutUrl = (
              await startCheckout(ctx.db, {
                offerId: order.offerId,
                buyerId: userId,
                email: ctx.session.user.email,
                requestKey: order.requestKey,
                consent: false,
                locale: "en",
                preparedEvent: {
                  maxAttendees: event.maxAttendees ?? null,
                  answers: registration.answers,
                },
              })
            ).url;
          }
        }
        return {
          registration: existing[0]!,
          alreadyRegistered: true,
          checkoutUrl,
        };
      }

      if (externalEventUrl(event) !== null) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This event is run on another site. Register there instead.",
        });
      }

      // Answers are checked before anything is written.
      const checked = validateAnswers(
        parseStoredQuestions(event.registrationQuestions),
        input.answers ?? {},
      );
      if (!checked.ok) {
        throw new TRPCError({ code: "BAD_REQUEST", message: ANSWERS_INVALID });
      }

      // The organizer sees who registered by name (ADR-0038).
      await ensureAccountNames(ctx.db, userId, input);

      const [countResult] = await ctx.db
        .select({ count: sql<number>`count(*)` })
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, input.eventId),
            sql`${eventRegistrations.status} IN ('registered', 'attended')`,
          ),
        );

      const currentCount = countResult?.count ?? 0;
      const maxAttendees = (event.maxAttendees as number | undefined) ?? null;
      const isFull = maxAttendees !== null && currentCount >= maxAttendees;

      const price = (event.price as number | undefined) ?? 0;
      const isPaid = price > 0;
      const connectedOffer = event.communityId
        ? await findResourceOffer(
            ctx.db,
            event.communityId,
            "event",
            input.eventId,
          )
        : null;
      if (connectedOffer) {
        if (!connectedOffer.published)
          throw new TRPCError({
            code: "PRECONDITION_FAILED",
            message: "Ticket sales are closed.",
          });
        if (!isFull) {
          const checkout = await startCheckout(ctx.db, {
            offerId: connectedOffer.id,
            buyerId: userId,
            email: ctx.session.user.email,
            requestKey: crypto.randomUUID(),
            consent: false,
            locale: "en",
            preparedEvent: { maxAttendees, answers: checked.answers },
          });
          const [registration] = await ctx.db
            .select()
            .from(eventRegistrations)
            .where(eq(eventRegistrations.paymentId, checkout.orderId))
            .limit(1);
          return {
            registration: registration!,
            alreadyRegistered: false,
            checkoutUrl: checkout.url,
          };
        }
      }
      const mollie = getMollie();

      if (isPaid && mollie && !isFull) {
        const appUrl = getAppUrl();
        const molliePayment = await mollie.payments.create({
          amount: {
            currency: "EUR",
            value: (price / 100).toFixed(2),
          },
          description: `AIT: ${event.title}`,
          redirectUrl: `${appUrl}/events/${event.slug}/payment`,
          webhookUrl: `${appUrl}/api/mollie/webhook`,
          metadata: {
            eventId: String(input.eventId),
            userId,
          },
        });

        const [registration] = await ctx.db
          .insert(eventRegistrations)
          .values({
            eventId: input.eventId,
            userId,
            status: "pending_payment",
            paymentId: molliePayment.id,
            paymentStatus: molliePayment.status,
            // The register button showed the sharing notice (ADR-0038).
            organizerNoticeAt: new Date(),
            answers: checked.answers,
          })
          .returning();

        return {
          registration: registration!,
          alreadyRegistered: false,
          checkoutUrl: molliePayment._links.checkout?.href ?? null,
        };
      }

      const attribution = !isPaid
        ? await resolveRegistrationAttribution(
            ctx.db,
            userId,
            input.eventId,
            ctx.headers,
            env.BETTER_AUTH_SECRET,
          )
        : {};
      const status = isFull ? "waitlisted" : "registered";

      const [registration] = await ctx.db
        .insert(eventRegistrations)
        .values({
          eventId: input.eventId,
          userId,
          status,
          ...attribution,
          // The register button showed the sharing notice (ADR-0038).
          organizerNoticeAt: new Date(),
          answers: checked.answers,
        })
        .returning();

      if (status === "registered") {
        const [profile] = await ctx.db
          .select()
          .from(memberProfiles)
          .where(eq(memberProfiles.userId, userId))
          .limit(1);

        if (profile) {
          await awardXp(ctx.db, userId, XP_AMOUNTS.REGISTER_EVENT);
        }

        await logActivity(ctx.db, {
          actorId: userId,
          actorType: "member",
          action: "event.register",
          targetType: "event",
          targetId: String(input.eventId),
          communityId: event.communityId ?? undefined,
          metadata: { eventTitle: event.title },
        });
      }

      // Only a confirmed seat gets the confirmation and its calendar invite;
      // a waitlisted member hears from us when a spot opens up.
      if (status === "registered") {
        void (async () => {
          try {
            const userName = ctx.session.user.name ?? "there";
            const email = ctx.session.user.email;
            if (email) {
              await sendRegistrationConfirmation(
                email,
                userName,
                await loadEventEmailData(ctx.db, event),
                toRegistrationCalendarInvite(
                  event,
                  { email, name: ctx.session.user.name },
                  "invite",
                ),
              );
            }
          } catch (e) {
            console.error("Failed to send registration email:", e);
          }
        })();
      }

      return {
        registration: registration!,
        alreadyRegistered: false,
        checkoutUrl: null,
      };
    }),

  /**
   * Change your answers to the event's registration questions, until the
   * event starts (#369). The organizer always sees the latest answers.
   */
  updateMyAnswers: protectedProcedure
    .input(z.object({ eventId: z.number(), answers: answersInputSchema }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const event = await getEvent(input.eventId);
      if (externalEventUrl(event) !== null) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Event not found" });
      }
      if (!canChangeAnswers(event)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The event has started; answers can no longer change.",
        });
      }

      const [registration] = await ctx.db
        .select({ id: eventRegistrations.id })
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, input.eventId),
            eq(eventRegistrations.userId, userId),
            sql`${eventRegistrations.status} IN ('registered', 'waitlisted', 'pending_payment')`,
          ),
        )
        .limit(1);
      if (!registration) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "You are not registered for this event",
        });
      }

      const checked = validateAnswers(
        parseStoredQuestions(event.registrationQuestions),
        input.answers,
      );
      if (!checked.ok) {
        throw new TRPCError({ code: "BAD_REQUEST", message: ANSWERS_INVALID });
      }

      await ctx.db
        .update(eventRegistrations)
        .set({ answers: checked.answers })
        .where(eq(eventRegistrations.id, registration.id));

      return { answers: checked.answers };
    }),

  cancelRegistration: protectedProcedure
    .input(z.object({ eventId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const [active] = await ctx.db
        .select({ status: eventRegistrations.status })
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, input.eventId),
            eq(eventRegistrations.userId, userId),
            sql`${eventRegistrations.status} NOT IN ('cancelled', 'payment_failed')`,
          ),
        )
        .limit(1);
      // Nothing to cancel: no email, and no seat to hand on.
      if (!active) return { success: true };

      // Only a confirmed seat frees a place for the waitlist, and only a
      // confirmed seat was sent a calendar invite to withdraw. A pending
      // payment or a waitlist spot holds neither.
      const hadSeat =
        active.status === "registered" || active.status === "attended";

      await ctx.db
        .update(eventRegistrations)
        .set({ status: "cancelled" })
        .where(
          and(
            eq(eventRegistrations.eventId, input.eventId),
            eq(eventRegistrations.userId, userId),
            sql`${eventRegistrations.status} NOT IN ('cancelled', 'payment_failed')`,
          ),
        );

      if (paymentsEnabled() && active.status === "pending_payment") {
        await ctx.db.transaction(async (tx) => {
          const released = await tx
            .update(paymentOrders)
            .set({ status: "expired" })
            .where(
              and(
                eq(paymentOrders.buyerId, userId),
                eq(paymentOrders.kind, "event"),
                eq(paymentOrders.resourceId, input.eventId),
                eq(paymentOrders.status, "pending"),
              ),
            )
            .returning({ id: paymentOrders.id });
          if (released.length)
            await tx
              .insert(paymentCommands)
              .values(
                released.map(({ id }) => ({
                  id: `expire-${id}`,
                  orderId: id,
                  kind: "expire_checkout" as const,
                })),
              )
              .onConflictDoNothing();
        });
      }

      const [nextWaitlisted] = hadSeat
        ? await ctx.db
            .select()
            .from(eventRegistrations)
            .where(
              and(
                eq(eventRegistrations.eventId, input.eventId),
                eq(eventRegistrations.status, "waitlisted"),
              ),
            )
            .orderBy(asc(eventRegistrations.registeredAt))
            .limit(1)
        : [];

      if (nextWaitlisted) {
        const paidEvent = paymentsEnabled()
          ? await getEvent(input.eventId)
          : null;
        const paidOffer = paidEvent?.communityId
          ? await findResourceOffer(
              ctx.db,
              paidEvent.communityId,
              "event",
              input.eventId,
            )
          : null;
        if (paidOffer?.published && paidEvent) {
          const [promotedUser] = await ctx.db
            .select({ name: user.name, email: user.email })
            .from(user)
            .where(eq(user.id, nextWaitlisted.userId))
            .limit(1);
          if (promotedUser?.email) {
            let paymentUrl: string | undefined;
            try {
              const checkout = await startCheckout(ctx.db, {
                offerId: paidOffer.id,
                buyerId: nextWaitlisted.userId,
                email: promotedUser.email,
                requestKey: crypto.randomUUID(),
                consent: false,
                locale: "en",
                preparedEvent: {
                  maxAttendees: paidEvent.maxAttendees ?? null,
                  answers: nextWaitlisted.answers,
                  registrationId: nextWaitlisted.id,
                },
              });
              paymentUrl = checkout.url;
            } catch {
              console.error("[payments] waitlist checkout requires retry", {
                eventId: input.eventId,
              });
            }
            try {
              await sendWaitlistPromotion(
                promotedUser.email,
                promotedUser.name ?? "there",
                await loadEventEmailData(ctx.db, paidEvent),
                undefined,
                { checkoutUrl: paymentUrl },
              );
            } catch {
              console.error("[payments] waitlist notice requires retry", {
                eventId: input.eventId,
              });
            }
          }
        } else if (!paidOffer) {
          await ctx.db
            .update(eventRegistrations)
            .set({ status: "registered" })
            .where(eq(eventRegistrations.id, nextWaitlisted.id));

          void (async () => {
            try {
              const event = await getEvent(input.eventId);
              const [promotedUser] = await ctx.db
                .select({ name: user.name, email: user.email })
                .from(user)
                .where(eq(user.id, nextWaitlisted.userId))
                .limit(1);
              if (promotedUser?.email) {
                await sendWaitlistPromotion(
                  promotedUser.email,
                  promotedUser.name ?? "there",
                  await loadEventEmailData(ctx.db, event),
                  toRegistrationCalendarInvite(
                    event,
                    { email: promotedUser.email, name: promotedUser.name },
                    "invite",
                  ),
                );
              }
            } catch (e) {
              console.error("Failed to send waitlist promotion email:", e);
            }
          })();
        }
      }

      void (async () => {
        try {
          const event = await getEvent(input.eventId);
          const userName = ctx.session.user.name ?? "there";
          const email = ctx.session.user.email;
          if (email) {
            await sendCancellationConfirmation(
              email,
              userName,
              await loadEventEmailData(ctx.db, event),
              hadSeat
                ? toRegistrationCalendarInvite(
                    event,
                    { email, name: ctx.session.user.name },
                    "cancel",
                  )
                : undefined,
            );
          }
        } catch (e) {
          console.error("Failed to send cancellation email:", e);
        }
      })();

      return { success: true };
    }),

  myRegistrations: protectedProcedure.query(async ({ ctx }) => {
    const userId = ctx.session.user.id;

    const registrations = await ctx.db
      .select()
      .from(eventRegistrations)
      .where(
        and(
          eq(eventRegistrations.userId, userId),
          sql`${eventRegistrations.status} NOT IN ('cancelled', 'payment_failed')`,
        ),
      );

    return registrations;
  }),

  registrationStatus: protectedProcedure
    .input(z.object({ eventId: z.number() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const [registration] = await ctx.db
        .select()
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, input.eventId),
            eq(eventRegistrations.userId, userId),
            sql`${eventRegistrations.status} NOT IN ('cancelled', 'payment_failed')`,
          ),
        )
        .limit(1);

      return registration ?? null;
    }),

  markIntent: protectedProcedure
    .input(z.object({ eventId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const payload = await getPayloadClient();
      const event = await payload.findByID({
        collection: "events",
        id: input.eventId,
      });
      if (
        !(await viewerMaySeeEvent(ctx.db, event.communityId ?? null, userId))
      ) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Event not found" });
      }

      if (externalEventUrl(event) === null) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Intent only applies to external events.",
        });
      }

      const existing = await ctx.db
        .select()
        .from(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, input.eventId),
            eq(eventRegistrations.userId, userId),
            sql`${eventRegistrations.status} NOT IN ('cancelled', 'payment_failed')`,
          ),
        )
        .limit(1);

      if (existing.length > 0) {
        return { registration: existing[0]!, alreadyMarked: true };
      }

      const [registration] = await ctx.db
        .insert(eventRegistrations)
        .values({
          eventId: input.eventId,
          userId,
          status: "intent",
        })
        .returning();

      await logActivity(ctx.db, {
        actorId: userId,
        actorType: "member",
        action: "event.intent",
        targetType: "event",
        targetId: String(input.eventId),
        communityId: event.communityId ?? undefined,
        metadata: { eventTitle: event.title },
      });

      return { registration: registration!, alreadyMarked: false };
    }),

  removeIntent: protectedProcedure
    .input(z.object({ eventId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      await ctx.db
        .delete(eventRegistrations)
        .where(
          and(
            eq(eventRegistrations.eventId, input.eventId),
            eq(eventRegistrations.userId, userId),
            eq(eventRegistrations.status, "intent"),
          ),
        );

      return { success: true };
    }),

  registrationCount: publicProcedure
    .input(
      z.object({
        eventId: z.number(),
        includeIntent: z.boolean().optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const visible = await viewerMaySeeEventById(
        ctx.db,
        input.eventId,
        ctx.session?.user?.id ?? null,
      );
      if (!visible) return 0;

      const statusFilter = input.includeIntent
        ? sql`${eventRegistrations.status} IN ('registered', 'attended', 'intent')`
        : sql`${eventRegistrations.status} IN ('registered', 'attended')`;

      const [result] = await ctx.db
        .select({ count: sql<number>`count(*)` })
        .from(eventRegistrations)
        .where(
          and(eq(eventRegistrations.eventId, input.eventId), statusFilter),
        );

      return result?.count ?? 0;
    }),

  getAttendees: publicProcedure
    .input(
      z.object({
        eventId: z.number(),
        limit: z.number().default(20),
        includeIntent: z.boolean().optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const visible = await viewerMaySeeEventById(
        ctx.db,
        input.eventId,
        ctx.session?.user?.id ?? null,
      );
      if (!visible) return [];

      const statusFilter = input.includeIntent
        ? sql`${eventRegistrations.status} IN ('registered', 'attended', 'intent')`
        : sql`${eventRegistrations.status} IN ('registered', 'attended')`;

      const rows = await ctx.db
        .select({
          userId: user.id,
          name: user.name,
          image: user.image,
          displayName: memberProfiles.displayName,
        })
        .from(eventRegistrations)
        .innerJoin(user, eq(eventRegistrations.userId, user.id))
        .leftJoin(
          memberProfiles,
          eq(eventRegistrations.userId, memberProfiles.userId),
        )
        .where(and(eq(eventRegistrations.eventId, input.eventId), statusFilter))
        .limit(input.limit);

      return rows.map((row) => ({
        userId: row.userId,
        displayName: row.displayName ?? row.name ?? "Anonymous",
        image: row.image,
      }));
    }),

  getCommunityEvents: publicProcedure
    .input(z.object({ communitySlug: z.string() }))
    .query(async ({ ctx, input }) => {
      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
        columns: { id: true },
      });
      if (!community) return [];

      const maySee = await viewerMaySeeEvent(
        ctx.db,
        community.id,
        ctx.session?.user?.id ?? null,
      );
      if (!maySee) return [];

      const payload = await getPayloadClient();
      const { docs } = await payload.find({
        collection: "events",
        where: {
          and: [
            { status: { equals: "published" } },
            { communityId: { equals: community.id } },
            // Persisted Luma rows (Slice K ingestion) are excluded here — the
            // live-merge below (`lumaEvents`) is the display source for this
            // community's Luma calendar. Without this, a synced-and-persisted
            // Luma event would render twice: once from this native `find`,
            // once from the live merge.
            { discoverySource: { not_equals: "luma" } },
          ],
        },
        sort: "date",
        draft: false,
        depth: 1,
      });

      const nativeEvents: CommunityListedEvent[] = docs.map((e) => ({
        id: e.id,
        title: e.title,
        slug: e.slug,
        description: null,
        type: e.type,
        date: e.date,
        startTime: e.startTime ?? null,
        endTime: e.endTime ?? null,
        timezone: e.timezone ?? null,
        location: e.location,
        format: e.format ?? undefined,
        city: e.city ?? null,
        country: e.country ?? null,
        maxAttendees: (e.maxAttendees as number | null) ?? null,
        image: null,
        status: e.status,
        communityId: community.id,
        source: "native" as const,
        lumaUrl: null,
        coverImageId:
          e.coverImage && typeof e.coverImage === "object"
            ? ((e.coverImage as { id: number }).id ?? null)
            : null,
        coverImageUrl:
          e.coverImage && typeof e.coverImage === "object"
            ? ((e.coverImage as { url?: string }).url ?? null)
            : null,
      }));

      let lumaEvents: CommunityListedEvent[] = [];

      const [integration] = await ctx.db
        .select()
        .from(communityLumaIntegrations)
        .where(
          and(
            eq(communityLumaIntegrations.communityId, community.id),
            eq(communityLumaIntegrations.isEnabled, true),
          ),
        )
        .limit(1);

      if (integration?.calendarApiId) {
        const cacheKey = `luma-events:${community.id}`;
        const cached = getCached<NormalizedEvent[]>(cacheKey);

        if (cached) {
          lumaEvents = cached;
        } else {
          try {
            const apiKey = decryptApiKey(integration.apiKeyEncrypted);
            const rawEvents = await getCalendarEvents(
              apiKey,
              integration.calendarApiId,
            );

            lumaEvents = rawEvents.map((e) =>
              normalizeLumaEvent(e, community.id),
            );
            setCached(cacheKey, lumaEvents);

            void ctx.db
              .update(communityLumaIntegrations)
              .set({ lastSyncCheck: new Date() })
              .where(eq(communityLumaIntegrations.id, integration.id));
          } catch (err) {
            console.error("Failed to fetch Luma events:", err);
          }
        }
      }

      const allEvents = [...nativeEvents, ...lumaEvents].sort(
        (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
      );

      return allEvents;
    }),

  createEvent: protectedProcedure
    .input(
      z.object({ communitySlug: z.string() }).extend(eventCreateSchema.shape),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
      });
      if (!community) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Community not found",
        });
      }

      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, userId),
        ),
      });
      if (
        membership?.status !== "active" ||
        (membership.role !== "owner" && membership.role !== "admin")
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only community admins can create events",
        });
      }

      const baseSlug = input.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80);
      const slug = `${baseSlug}-${Date.now()}`;

      const payload = await getPayloadClient();
      const event = await payload.create({
        collection: "events",
        data: {
          slug,
          status: "published",
          communityId: community.id,
          ...(await buildEventPayloadData(payload, input)),
          // The admin who creates it runs it (ADR-0038).
          organizerId: userId,
        },
      });

      await rememberEventAiFromEdit(event.id, input);

      await logActivity(ctx.db, {
        actorId: userId,
        actorType: "member",
        action: "event.create",
        targetType: "event",
        targetId: String(event.id),
        communityId: community.id,
        metadata: { title: input.title, communitySlug: input.communitySlug },
      });

      return event;
    }),

  updateEvent: protectedProcedure
    .input(
      z
        .object({
          eventId: z.number(),
          communitySlug: z.string(),
        })
        .merge(eventUpsertSchema.partial()),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
      });
      if (!community) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Community not found",
        });
      }

      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, userId),
        ),
      });
      if (
        membership?.status !== "active" ||
        (membership.role !== "owner" && membership.role !== "admin")
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only community admins can update events",
        });
      }

      const payload = await getPayloadClient();

      const existingEvent = await payload.findByID({
        collection: "events",
        id: input.eventId,
        depth: 0,
      });
      if (
        !existingEvent?.communityId ||
        existingEvent.communityId !== community.id
      ) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Event not found in this community",
        });
      }

      const data: Record<string, unknown> = {};
      if (input.title !== undefined)
        data.title = repairEventEncoding(input.title);
      if (input.description !== undefined)
        data.description = plainTextToLexical(
          stripListingPolicy(input.description),
        );
      if (input.summary !== undefined)
        data.summary = normalizeOptionalString(
          stripListingPolicy(input.summary),
        );
      if (input.type !== undefined) data.type = input.type;
      if (input.date !== undefined) data.date = input.date;
      if (input.startTime !== undefined)
        data.startTime = normalizeOptionalString(input.startTime);
      if (input.timezone !== undefined)
        data.timezone = normalizeOptionalString(input.timezone);
      if (input.endTime !== undefined)
        data.endTime = normalizeOptionalString(input.endTime);
      if (input.location !== undefined) data.location = input.location;
      if (input.format !== undefined) data.format = input.format;
      if (input.region !== undefined)
        data.region = normalizeOptionalString(input.region);
      if (input.country !== undefined)
        data.country = normalizeOptionalString(input.country);
      if (input.city !== undefined)
        data.city = normalizeOptionalString(input.city);
      if (input.focus !== undefined) data.focus = input.focus;
      if (input.level !== undefined) data.level = input.level;
      if (input.audience !== undefined)
        data.audience = await resolveAudienceIds(payload, input.audience);
      if (input.sourceUrl !== undefined)
        data.sourceUrl = normalizeOptionalString(input.sourceUrl);
      if (input.aitFitScore !== undefined) data.aitFitScore = input.aitFitScore;
      if (input.tags !== undefined)
        data.tags = input.tags
          .map((tag) => ({ tag: tag.trim() }))
          .filter((entry) => entry.tag.length > 0);
      if (input.curatedByAgent !== undefined)
        data.curatedByAgent = input.curatedByAgent;
      if (input.discoverySource !== undefined)
        data.discoverySource = normalizeOptionalString(input.discoverySource);
      if (input.confidenceScore !== undefined)
        data.confidenceScore = input.confidenceScore;
      if (input.lastVerifiedAt !== undefined)
        data.lastVerifiedAt = input.lastVerifiedAt
          ? new Date(input.lastVerifiedAt).toISOString()
          : null;
      if (input.videoUrl !== undefined)
        data.videoUrl = normalizeOptionalString(input.videoUrl);
      if (input.maxAttendees !== undefined)
        data.maxAttendees = input.maxAttendees;
      if (input.coverImage !== undefined) data.coverImage = input.coverImage;
      if (input.registrationQuestions !== undefined)
        data.registrationQuestions = input.registrationQuestions;

      const event = await payload.update({
        collection: "events",
        id: input.eventId,
        data,
      });

      await rememberEventAiFromEdit(event.id, input, existingEvent);

      await logActivity(ctx.db, {
        actorId: userId,
        actorType: "member",
        action: "event.update",
        targetType: "event",
        targetId: String(input.eventId),
        metadata: { title: event.title, communitySlug: input.communitySlug },
      });

      return event;
    }),

  cancelEvent: protectedProcedure
    .input(
      z.object({
        eventId: z.number(),
        communitySlug: z.string(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
      });
      if (!community) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Community not found",
        });
      }

      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, userId),
        ),
      });
      if (
        membership?.status !== "active" ||
        (membership.role !== "owner" && membership.role !== "admin")
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only community admins can cancel events",
        });
      }

      const payload = await getPayloadClient();
      const existingEvent = await payload.findByID({
        collection: "events",
        id: input.eventId,
        depth: 0,
      });
      if (
        !existingEvent?.communityId ||
        existingEvent.communityId !== community.id
      ) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Event not found in this community",
        });
      }
      assertEventCancellable(existingEvent);

      await payload.update({
        collection: "events",
        id: input.eventId,
        data: { status: "cancelled" },
      });

      await ctx.db
        .update(eventRegistrations)
        .set({ status: "cancelled" })
        .where(
          and(
            eq(eventRegistrations.eventId, input.eventId),
            sql`${eventRegistrations.status} IN ('registered', 'waitlisted')`,
          ),
        );

      await logActivity(ctx.db, {
        actorId: userId,
        actorType: "member",
        action: "event.cancel",
        targetType: "event",
        targetId: String(input.eventId),
        metadata: { communitySlug: input.communitySlug },
      });

      return { success: true };
    }),

  /**
   * Who organizes each of a community's events, for its owner and admins.
   * `canChange` tells the page where to offer "Change": the owner on every
   * event, the organizer on their own.
   */
  communityEventOrganizers: protectedProcedure
    .input(z.object({ communitySlug: z.string() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
        columns: { id: true },
      });
      if (!community) return [];
      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, userId),
        ),
        columns: { role: true, status: true },
      });
      if (!canSeeEventOrganizers(membership)) return [];

      const payload = await getPayloadClient();
      const { docs } = await payload.find({
        collection: "events",
        where: { communityId: { equals: community.id } },
        select: { organizerId: true, sourceUrl: true },
        limit: 0,
        depth: 0,
      });
      const native = docs.filter((e) => externalEventUrl(e) === null);

      const organizerIds = [
        ...new Set(
          native
            .map((e) => e.organizerId)
            .filter((id): id is string => Boolean(id)),
        ),
      ];
      const people =
        organizerIds.length === 0
          ? []
          : await ctx.db
              .select({
                userId: user.id,
                name: user.name,
                displayName: memberProfiles.displayName,
              })
              .from(user)
              .leftJoin(memberProfiles, eq(memberProfiles.userId, user.id))
              .where(inArray(user.id, organizerIds));
      const nameById = new Map(people.map((p) => [p.userId, memberName(p)]));

      return native.map((e) => ({
        eventId: e.id,
        organizer: e.organizerId
          ? {
              userId: e.organizerId,
              name: nameById.get(e.organizerId) ?? "Former member",
            }
          : null,
        canChange: canSetEventOrganizer({
          event: { organizerId: e.organizerId, communityId: community.id },
          actorId: userId,
          actorMembership: membership,
        }),
      }));
    }),

  /** Tracked sharing links, restricted to the active event organizer. */
  registrationSourceLinks: protectedProcedure
    .input(
      z.object({
        eventId: z.number(),
        locale: z.enum(["en", "nl"]).default("en"),
      }),
    )
    .query(async ({ ctx, input }) => {
      const resolved = await resolveOrganizerEvent(
        ctx.db,
        ctx.session.user.id,
        { id: input.eventId },
      );
      if (!resolved)
        throw new TRPCError({ code: "NOT_FOUND", message: "Event not found" });
      const { event } = resolved;
      if (event.status !== "published" || (event.price ?? 0) > 0) return [];
      return REGISTRATION_PROVIDERS.map((source) => ({
        source,
        url: `${getAppUrl()}/api/events/ref/${createSourceToken(event.id, source, "link", env.BETTER_AUTH_SECRET)}?locale=${input.locale}`,
      }));
    }),

  /** The organizer-only attendee list (ADR-0038). */
  attendees: protectedProcedure
    .input(z.object({ eventId: z.number() }))
    .query(async ({ ctx, input }) => {
      const view = await readAttendeesForOrganizer(
        ctx.db,
        ctx.session.user.id,
        { id: input.eventId },
      );
      if (!view) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Event not found" });
      }
      return view;
    }),

  /**
   * Check a registered member in at the door, or undo it (#369). Only the
   * event's organizer; anyone else gets NOT_FOUND, like the list itself.
   */
  setCheckedIn: protectedProcedure
    .input(
      z.object({ registrationId: z.string().min(1), checkedIn: z.boolean() }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const [registration] = await ctx.db
        .select({
          id: eventRegistrations.id,
          eventId: eventRegistrations.eventId,
          userId: eventRegistrations.userId,
          status: eventRegistrations.status,
          checkedInAt: eventRegistrations.checkedInAt,
        })
        .from(eventRegistrations)
        .where(eq(eventRegistrations.id, input.registrationId))
        .limit(1);
      const access = registration
        ? await resolveOrganizerEvent(ctx.db, userId, {
            id: registration.eventId,
          })
        : null;
      if (!registration || !access) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Registration not found",
        });
      }

      const next = checkInTransition(registration, input.checkedIn);
      if (!next) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only registered members can be checked in.",
        });
      }

      await ctx.db
        .update(eventRegistrations)
        .set(next)
        .where(eq(eventRegistrations.id, registration.id));

      await logActivity(ctx.db, {
        actorId: userId,
        actorType: "member",
        action: input.checkedIn ? "event.check_in" : "event.check_in_undo",
        targetType: "event",
        targetId: String(registration.eventId),
        communityId: access.community.id,
        metadata: { registrationId: registration.id },
      });

      // Attending counts for the member's Regular track. The event's first
      // check-in means it took place, which is the one moment the
      // organizer's Host track can move (later check-ins of the same event
      // cannot). Undo revokes nothing.
      if (next.status === "attended" && registration.status !== "attended") {
        await evaluateBadges(ctx.db, registration.userId, ["regular"]);
        if (await isFirstCheckIn(ctx.db, registration.eventId)) {
          await evaluateBadges(ctx.db, userId, ["host"]);
        }
      }

      return next;
    }),

  /**
   * Where the viewer can open the event's attendee list, or null. Lets a
   * page that is the same for everyone show the link to its organizer only.
   */
  attendeesLink: protectedProcedure
    .input(z.object({ eventId: z.number() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const payload = await getPayloadClient();
      const event = await payload.findByID({
        collection: "events",
        id: input.eventId,
        depth: 0,
        disableErrors: true,
      });
      // Cheap exits first: most viewers are not the organizer.
      if (!event?.communityId || event.organizerId !== userId) return null;
      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.id, event.communityId),
          isNull(communities.deletedAt),
        ),
        columns: { slug: true },
      });
      if (!community) return null;
      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, event.communityId),
          eq(communityMemberships.userId, userId),
        ),
        columns: { status: true },
      });
      if (!canViewEventAttendees({ event, viewerId: userId, membership })) {
        return null;
      }
      return `/communities/${community.slug}/events/${event.slug}/attendees`;
    }),

  /** Active members of the event's community who could take it over. */
  organizerCandidates: protectedProcedure
    .input(
      z.object({
        eventId: z.number(),
        query: z.string().trim().max(100).default(""),
      }),
    )
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;
      const { event, community, membership } =
        await loadCommunityEventForOrganizer(ctx.db, input.eventId, userId);
      if (
        !canSetEventOrganizer({
          event,
          actorId: userId,
          actorMembership: membership,
        })
      ) {
        throw new TRPCError({ code: "NOT_FOUND", message: "Event not found" });
      }

      const pattern = `%${escapeLike(input.query)}%`;
      const rows = await ctx.db
        .select({
          userId: communityMemberships.userId,
          role: communityMemberships.role,
          name: user.name,
          displayName: memberProfiles.displayName,
          image: user.image,
        })
        .from(communityMemberships)
        .innerJoin(user, eq(communityMemberships.userId, user.id))
        .leftJoin(
          memberProfiles,
          eq(communityMemberships.userId, memberProfiles.userId),
        )
        .where(
          and(
            eq(communityMemberships.communityId, community.id),
            eq(communityMemberships.status, "active"),
            input.query
              ? or(
                  ilike(user.name, pattern),
                  ilike(memberProfiles.displayName, pattern),
                )
              : undefined,
          ),
        )
        .orderBy(asc(memberProfiles.displayName), asc(user.name))
        .limit(20);

      return rows.map((r) => ({
        userId: r.userId,
        name: memberName(r),
        image: r.image,
        role: r.role,
        isCurrent: r.userId === event.organizerId,
      }));
    }),

  /**
   * Hand an event to another active member of its community. Allowed for
   * the community owner and the current organizer (canSetEventOrganizer).
   */
  setOrganizer: protectedProcedure
    .input(z.object({ eventId: z.number(), userId: z.string().min(1) }))
    .mutation(async ({ ctx, input }) => {
      const actorId = ctx.session.user.id;
      const { payload, event, community, membership } =
        await loadCommunityEventForOrganizer(ctx.db, input.eventId, actorId);
      if (
        !canSetEventOrganizer({
          event,
          actorId,
          actorMembership: membership,
        })
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            "Only the community owner or the event's organizer can change the organizer",
        });
      }
      if (event.organizerId === input.userId) {
        return { organizerId: input.userId, changed: false };
      }

      const target = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, input.userId),
        ),
        columns: { role: true, status: true },
      });
      if (!isEligibleOrganizer(target)) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "The organizer must be an active member of the community",
        });
      }

      await payload.update({
        collection: "events",
        id: input.eventId,
        data: { organizerId: input.userId },
        context: { skipGeocode: true },
      });

      await logActivity(ctx.db, {
        actorId,
        actorType: "member",
        action: "event.organizer_change",
        targetType: "event",
        targetId: String(input.eventId),
        communityId: community.id,
        metadata: {
          eventTitle: event.title,
          from: event.organizerId ?? null,
          to: input.userId,
        },
      });

      if (input.userId !== actorId) {
        await ctx.db.insert(notifications).values({
          userId: input.userId,
          type: "event_organizer",
          title: "You are now an event organizer",
          content: `You now organize "${event.title}" in ${community.name}.`,
          metadata: {
            eventId: String(input.eventId),
            communitySlug: community.slug,
          },
        });
      }

      return { organizerId: input.userId, changed: true };
    }),

  submitEvent: protectedProcedure
    .input(
      z.object({ communitySlug: z.string() }).extend(eventCreateSchema.shape),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
      });
      if (!community) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Community not found",
        });
      }

      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, userId),
        ),
      });
      if (membership?.status !== "active") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You must be an active community member to submit events",
        });
      }

      const baseSlug = input.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 80);
      const slug = `${baseSlug}-${Date.now()}`;

      const payload = await getPayloadClient();
      const event = await payload.create({
        collection: "events",
        data: {
          slug,
          status: "draft" as const,
          communityId: community.id,
          submittedBy: userId,
          ...(await buildEventPayloadData(payload, input)),
          // The member who proposes it runs it (ADR-0038).
          organizerId: userId,
          // Strip curation-only fields that members cannot set
          // is_ai is stored after the insert from the submitted text. A
          // non-AI reading does not reject the submission.
          aitFitScore: undefined,
          curatedByAgent: false,
          confidenceScore: undefined,
          discoverySource: undefined,
          lastVerifiedAt: undefined,
        },
      });

      await rememberEventAiFromEdit(event.id, input);

      // Notify all admins/owners/moderators of this community
      const admins = await ctx.db
        .select({ userId: communityMemberships.userId })
        .from(communityMemberships)
        .where(
          and(
            eq(communityMemberships.communityId, community.id),
            eq(communityMemberships.status, "active"),
            sql`${communityMemberships.role} IN ('owner', 'admin', 'moderator')`,
          ),
        );

      if (admins.length > 0) {
        await ctx.db.insert(notifications).values(
          admins.map(({ userId: adminId }) => ({
            userId: adminId,
            type: "event_submitted",
            title: "New event pending approval",
            content: `"${input.title}" was submitted for review in ${community.name}.`,
            metadata: {
              eventId: String(event.id),
              communitySlug: input.communitySlug,
            },
            communityId: community.id,
          })),
        );
      }

      await logActivity(ctx.db, {
        actorId: userId,
        actorType: "member",
        action: "event.submit",
        targetType: "event",
        targetId: String(event.id),
        communityId: community.id,
        metadata: { title: input.title, communitySlug: input.communitySlug },
      });

      return event;
    }),

  importEventFromUrl: protectedProcedure
    .input(
      z.object({
        communitySlug: z.string(),
        url: z
          .string()
          .url()
          .refine((u) => u.startsWith("https://"), {
            message: "Event link must start with https://",
          }),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      // Only active community members may use the importer (it makes outbound
      // fetches and can create media docs), matching the submitEvent gate.
      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
        columns: { id: true },
      });
      if (!community) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Community not found",
        });
      }

      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, userId),
        ),
      });
      if (membership?.status !== "active") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You must be an active community member to import events",
        });
      }

      const rateLimit = checkEventImportRateLimit(userId);
      if (!rateLimit.allowed) {
        throw new TRPCError({
          code: "TOO_MANY_REQUESTS",
          message: `Too many imports — try again in ${rateLimit.retryAfterSecs}s.`,
        });
      }

      const payload = await getPayloadClient();
      try {
        return await runEventImport(input.url, payload);
      } catch {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message:
            "Couldn't read that link — please check the URL or fill the form manually.",
        });
      }
    }),

  getPendingCommunityEvents: protectedProcedure
    .input(z.object({ communitySlug: z.string() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
        columns: { id: true, name: true },
      });
      if (!community) return [];

      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, userId),
        ),
      });
      if (
        membership?.status !== "active" ||
        (membership.role !== "owner" &&
          membership.role !== "admin" &&
          membership.role !== "moderator")
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            "Only community admins and moderators can view pending events",
        });
      }

      const payload = await getPayloadClient();
      const { docs } = await payload.find({
        collection: "events",
        where: {
          and: [
            { status: { equals: "draft" } },
            { communityId: { equals: community.id } },
          ],
        },
        sort: "createdAt",
        draft: false,
        depth: 1,
      });

      return docs.map((e) => ({
        id: e.id,
        title: e.title,
        slug: e.slug,
        type: e.type,
        date: e.date,
        startTime: e.startTime ?? null,
        endTime: e.endTime ?? null,
        timezone: e.timezone ?? null,
        location: e.location,
        format: e.format ?? null,
        city: e.city ?? null,
        country: e.country ?? null,
        status: e.status,
        submittedBy: e.submittedBy ?? null,
        communityId: community.id,
        coverImageId:
          e.coverImage && typeof e.coverImage === "object"
            ? ((e.coverImage as { id: number }).id ?? null)
            : null,
        coverImageUrl:
          e.coverImage && typeof e.coverImage === "object"
            ? ((e.coverImage as { url?: string }).url ?? null)
            : null,
        // `e.audience` is populated (depth: 1 above) with full `Audience`
        // docs; expose slug + name for the queue's conflict-check badge
        // (I-T4 / #208). Entries that come back as bare ids (unpopulated)
        // are dropped defensively — mirrors getEventForEdit above.
        audience: Array.isArray(e.audience)
          ? e.audience
              .filter(
                (entry): entry is Audience =>
                  typeof entry === "object" && entry !== null,
              )
              .map((entry) => ({ slug: entry.slug, name: entry.name }))
          : [],
      }));
    }),

  getMyEventSubmissions: protectedProcedure
    .input(z.object({ communitySlug: z.string() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
        columns: { id: true },
      });
      if (!community) return [];

      const payload = await getPayloadClient();
      const { docs } = await payload.find({
        collection: "events",
        where: {
          and: [
            { submittedBy: { equals: userId } },
            { communityId: { equals: community.id } },
            {
              or: [
                { status: { equals: "draft" } },
                { status: { equals: "rejected" } },
              ],
            },
          ],
        },
        sort: "createdAt",
        draft: false,
        depth: 1,
      });

      return docs.map((e) => ({
        id: e.id,
        title: e.title,
        slug: e.slug,
        type: e.type,
        date: e.date,
        startTime: e.startTime ?? null,
        endTime: e.endTime ?? null,
        timezone: e.timezone ?? null,
        location: e.location,
        format: e.format ?? null,
        city: e.city ?? null,
        country: e.country ?? null,
        status: e.status,
        communityId: community.id,
        coverImageId:
          e.coverImage && typeof e.coverImage === "object"
            ? ((e.coverImage as { id: number }).id ?? null)
            : null,
        coverImageUrl:
          e.coverImage && typeof e.coverImage === "object"
            ? ((e.coverImage as { url?: string }).url ?? null)
            : null,
      }));
    }),

  // Full editable record for one event, used to pre-fill the edit/resubmit
  // form. Authorized for community admins/owners (edit) or the original
  // submitter (resubmit). Returns fields shaped for the form (strings, with
  // rich-text description flattened to plain text).
  getEventForEdit: protectedProcedure
    .input(z.object({ eventId: z.number(), communitySlug: z.string() }))
    .query(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
        columns: { id: true },
      });
      if (!community) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Community not found",
        });
      }

      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, userId),
        ),
      });
      if (membership?.status !== "active") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You must be an active community member",
        });
      }

      const payload = await getPayloadClient();
      const e = await payload.findByID({
        collection: "events",
        id: input.eventId,
        depth: 1,
      });
      if (e?.communityId !== community.id) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Event not found in this community",
        });
      }

      const isAdmin =
        membership.role === "owner" || membership.role === "admin";
      const isSubmitter = e.submittedBy === userId;
      if (!isAdmin && !isSubmitter) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You can only edit your own submissions",
        });
      }

      const cover =
        e.coverImage && typeof e.coverImage === "object"
          ? (e.coverImage as { id: number; url?: string })
          : null;

      const tags = Array.isArray(e.tags)
        ? (e.tags as { tag?: string }[])
            .map((entry) => entry.tag?.trim())
            .filter((tag): tag is string => Boolean(tag))
            .join(", ")
        : "";

      return {
        title: e.title ?? "",
        summary: e.summary ?? "",
        description: lexicalToPlainText(e.description),
        type: e.type,
        date: typeof e.date === "string" ? (e.date.split("T")[0] ?? "") : "",
        endDate: e.endDate?.slice(0, 10) ?? null,
        startTime: e.startTime ?? "",
        endTime: e.endTime ?? "",
        timezone: e.timezone ?? "",
        location: e.location ?? "",
        format: e.format ?? "",
        region: e.region ?? "",
        country: e.country ?? "",
        city: e.city ?? "",
        focus: e.focus ?? "",
        level: e.level ?? "",
        // `e.audience` is populated (depth: 1 above) with full `Audience`
        // docs; expose slug + name so the form can render chips and submit
        // slugs back through the tRPC slug-based API boundary. Entries that
        // come back as bare ids (unpopulated) are dropped defensively.
        audience: Array.isArray(e.audience)
          ? e.audience
              .filter(
                (entry): entry is Audience =>
                  typeof entry === "object" && entry !== null,
              )
              .map((entry) => ({ slug: entry.slug, name: entry.name }))
          : [],
        sourceUrl: e.sourceUrl ?? "",
        aitFitScore: e.aitFitScore != null ? String(e.aitFitScore) : "",
        tags,
        curatedByAgent: Boolean(e.curatedByAgent),
        discoverySource: e.discoverySource ?? "",
        confidenceScore:
          e.confidenceScore != null ? String(e.confidenceScore) : "",
        lastVerifiedAt:
          typeof e.lastVerifiedAt === "string"
            ? e.lastVerifiedAt.slice(0, 16)
            : "",
        videoUrl: e.videoUrl ?? "",
        maxAttendees: e.maxAttendees != null ? String(e.maxAttendees) : "",
        registrationQuestions: parseStoredQuestions(e.registrationQuestions),
        coverImageId: cover?.id ?? null,
        coverImageUrl: cover?.url ?? null,
      };
    }),

  approveEvent: protectedProcedure
    .input(z.object({ eventId: z.number(), communitySlug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
      });
      if (!community) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Community not found",
        });
      }

      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, userId),
        ),
      });
      if (
        membership?.status !== "active" ||
        (membership.role !== "owner" &&
          membership.role !== "admin" &&
          membership.role !== "moderator")
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only community admins and moderators can approve events",
        });
      }

      const payload = await getPayloadClient();
      const existing = await payload.findByID({
        collection: "events",
        id: input.eventId,
        depth: 0,
      });
      if (existing?.communityId !== community.id) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Event not found in this community",
        });
      }

      if (existing.status !== "draft") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only draft events can be approved",
        });
      }

      await payload.update({
        collection: "events",
        id: input.eventId,
        data: { status: "published" },
      });

      const submittedBy = existing.submittedBy ?? undefined;
      if (submittedBy) {
        await ctx.db.insert(notifications).values({
          userId: submittedBy,
          type: "event_approved",
          title: "Your event was approved",
          content: `"${existing.title}" is now published in ${community.name}.`,
          metadata: {
            eventId: String(input.eventId),
            communitySlug: input.communitySlug,
          },
          communityId: community.id,
        });
      }

      await logActivity(ctx.db, {
        actorId: userId,
        actorType: "member",
        action: "event.approve",
        targetType: "event",
        targetId: String(input.eventId),
        metadata: { communitySlug: input.communitySlug },
      });

      return { success: true };
    }),

  rejectEvent: protectedProcedure
    .input(z.object({ eventId: z.number(), communitySlug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
      });
      if (!community) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Community not found",
        });
      }

      const membership = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, userId),
        ),
      });
      if (
        membership?.status !== "active" ||
        (membership.role !== "owner" &&
          membership.role !== "admin" &&
          membership.role !== "moderator")
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only community admins and moderators can reject events",
        });
      }

      const payload = await getPayloadClient();
      const existing = await payload.findByID({
        collection: "events",
        id: input.eventId,
        depth: 0,
      });
      if (existing?.communityId !== community.id) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Event not found in this community",
        });
      }

      if (existing.status !== "draft") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only draft events can be rejected",
        });
      }

      await payload.update({
        collection: "events",
        id: input.eventId,
        data: { status: "rejected" },
      });

      const submittedBy = existing.submittedBy ?? undefined;
      if (submittedBy) {
        await ctx.db.insert(notifications).values({
          userId: submittedBy,
          type: "event_rejected",
          title: "Your event needs revision",
          content: `"${existing.title}" was not approved in ${community.name}. You can edit and resubmit.`,
          metadata: {
            eventId: String(input.eventId),
            communitySlug: input.communitySlug,
          },
          communityId: community.id,
        });
      }

      await logActivity(ctx.db, {
        actorId: userId,
        actorType: "member",
        action: "event.reject",
        targetType: "event",
        targetId: String(input.eventId),
        // The submitter, so their agent hears the outcome.
        metadata: {
          communitySlug: input.communitySlug,
          ...(submittedBy ? { submittedBy } : {}),
        },
      });

      return { success: true };
    }),

  resubmitEvent: protectedProcedure
    .input(
      z
        .object({ eventId: z.number(), communitySlug: z.string() })
        .merge(eventUpsertSchema.partial()),
    )
    .mutation(async ({ ctx, input }) => {
      const userId = ctx.session.user.id;

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.communitySlug),
          isNull(communities.deletedAt),
        ),
      });
      if (!community) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Community not found",
        });
      }

      const payload = await getPayloadClient();
      const existing = await payload.findByID({
        collection: "events",
        id: input.eventId,
        depth: 0,
      });

      if (
        existing?.communityId !== community.id ||
        existing.submittedBy !== userId
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You can only resubmit your own rejected events",
        });
      }

      if ((existing.status as string) !== "rejected") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Only rejected events can be resubmitted",
        });
      }

      // Build partial update data (same pattern as updateEvent)
      const data: Record<string, unknown> = { status: "draft" };
      if (input.title !== undefined)
        data.title = repairEventEncoding(input.title);
      if (input.description !== undefined)
        data.description = plainTextToLexical(
          stripListingPolicy(input.description ?? ""),
        );
      if (input.summary !== undefined)
        data.summary = normalizeOptionalString(
          stripListingPolicy(input.summary),
        );
      if (input.type !== undefined) data.type = input.type;
      if (input.date !== undefined) data.date = input.date;
      if (input.startTime !== undefined)
        data.startTime = normalizeOptionalString(input.startTime);
      if (input.timezone !== undefined)
        data.timezone = normalizeOptionalString(input.timezone);
      if (input.endTime !== undefined)
        data.endTime = normalizeOptionalString(input.endTime);
      if (input.location !== undefined) data.location = input.location;
      if (input.format !== undefined) data.format = input.format;
      if (input.region !== undefined)
        data.region = normalizeOptionalString(input.region);
      if (input.country !== undefined)
        data.country = normalizeOptionalString(input.country);
      if (input.city !== undefined)
        data.city = normalizeOptionalString(input.city);
      if (input.focus !== undefined) data.focus = input.focus;
      if (input.level !== undefined) data.level = input.level;
      if (input.audience !== undefined)
        data.audience = await resolveAudienceIds(payload, input.audience);
      if (input.sourceUrl !== undefined)
        data.sourceUrl = normalizeOptionalString(input.sourceUrl);
      if (input.tags !== undefined)
        data.tags = input.tags
          .map((tag: string) => ({ tag: tag.trim() }))
          .filter((entry: { tag: string }) => entry.tag.length > 0);
      if (input.videoUrl !== undefined)
        data.videoUrl = normalizeOptionalString(input.videoUrl);
      if (input.maxAttendees !== undefined)
        data.maxAttendees = input.maxAttendees;
      if (input.coverImage !== undefined) data.coverImage = input.coverImage;
      if (input.registrationQuestions !== undefined)
        data.registrationQuestions = input.registrationQuestions;

      const event = await payload.update({
        collection: "events",
        id: input.eventId,
        data,
      });

      await rememberEventAiFromEdit(event.id, input, existing);

      // Notify admins/mods that a resubmission is pending
      const admins = await ctx.db
        .select({ userId: communityMemberships.userId })
        .from(communityMemberships)
        .where(
          and(
            eq(communityMemberships.communityId, community.id),
            eq(communityMemberships.status, "active"),
            sql`${communityMemberships.role} IN ('owner', 'admin', 'moderator')`,
          ),
        );

      if (admins.length > 0) {
        await ctx.db.insert(notifications).values(
          admins.map(({ userId: adminId }) => ({
            userId: adminId,
            type: "event_submitted",
            title: "Event resubmitted for approval",
            content: `"${existing.title}" was resubmitted for review in ${community.name}.`,
            metadata: {
              eventId: String(input.eventId),
              communitySlug: input.communitySlug,
            },
            communityId: community.id,
          })),
        );
      }

      await logActivity(ctx.db, {
        actorId: userId,
        actorType: "member",
        action: "event.resubmit",
        targetType: "event",
        targetId: String(input.eventId),
        metadata: { communitySlug: input.communitySlug },
      });

      return event;
    }),

  // Slice H (#205): scheduling-conflict check for the organizer form. Thin
  // glue — audience expansion, corpus fetch, and wire-shaping (incl.
  // tentative-hold anonymization) all live in server/events/conflicts/*; the
  // rule and slot-suggestion math are pure (ADR-0035: no live external calls
  // anywhere in this path).
  checkConflicts: protectedProcedure
    .input(
      z.object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}($|T)/),
        startTime: z
          .string()
          .regex(/^\d{2}:\d{2}$/)
          .optional(),
        endTime: z
          .string()
          .regex(/^\d{2}:\d{2}$/)
          .optional(),
        timezone: z.string().optional(),
        format: z.enum(["online", "in-person", "hybrid"]).default("online"),
        city: z.string().optional(),
        latitude: z.number().optional(),
        longitude: z.number().optional(),
        audience: z.array(z.string()).min(1).max(8),
        excludeEventId: z.number().optional(),
      }),
    )
    .query(async ({ ctx, input }) => {
      const timezone = isValidTimeZone(input.timezone)
        ? input.timezone
        : DEFAULT_EVENT_TIMEZONE;

      const payload = await getPayloadClient();
      const { direct, relatedIdSet } = await expandAudiences(
        payload,
        input.audience,
      );

      if (direct.length === 0) {
        return { conflicts: [], suggestions: [], checkedAudiences: [] };
      }

      // #212: excludeEventId is honored only for the event's own submitter
      // or an active community owner/admin/moderator — otherwise dropped, so
      // a caller can't sweep ids to de-anonymize someone else's tentative
      // hold. See exclude-ownership.ts's isCommunityEventReviewer for the
      // source of truth on which roles qualify.
      const excludeEventId = await resolveExcludeEventId(
        payload,
        ctx.db,
        ctx.session,
        input.excludeEventId,
      );

      const checkedAudiences = direct.map(({ slug, name }) => ({
        slug,
        name,
      }));
      const audienceIdsExpanded = Array.from(
        new Set([...direct.map((a) => a.id), ...relatedIdSet]),
      );

      const { dateFrom, dateTo } = corpusDateWindow(input.date);
      const corpus = await fetchCorpus(payload, {
        dateFrom,
        dateTo,
        audienceIdsExpanded,
        excludeEventId,
      });

      const candidate: ConflictCandidate = {
        date: input.date,
        startTime: input.startTime ?? null,
        endTime: input.endTime ?? null,
        timezone,
        format: input.format,
        city: input.city ?? null,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        audienceIds: direct.map((a) => a.id),
      };

      const verdicts = corpus
        .map((event) => evaluateConflict(candidate, event, relatedIdSet))
        .filter((verdict) => verdict !== null);

      verdicts.sort((a, b) => {
        const gradeDiff =
          CONFLICT_GRADE_ORDER.indexOf(a.grade) -
          CONFLICT_GRADE_ORDER.indexOf(b.grade);
        if (gradeDiff !== 0) return gradeDiff;
        const tentativeDiff = Number(a.tentative) - Number(b.tentative);
        if (tentativeDiff !== 0) return tentativeDiff;
        return a.event.date.localeCompare(b.event.date);
      });

      const suggestions = suggestSlots({
        candidate,
        corpus,
        relatedIdSet,
        audiences: direct.map(({ id, slug, preferredSlots }) => ({
          id,
          slug,
          preferredSlots,
        })),
        now: new Date(),
      });

      return {
        conflicts: verdicts.map(toWireConflict),
        suggestions,
        checkedAudiences,
      };
    }),
});
