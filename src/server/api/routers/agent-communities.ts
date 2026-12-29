// src/server/api/routers/agent-communities.ts
//
// Community procedures for the Agent API (v0.4.0).
// Exported as a plain object to be spread into the main agent router.

import { publicImageUrlSchema } from "@/server/agent/public-image-url";
import { z } from "zod";
import { escapeLike } from "@/server/db/escape-like";
import {
  and,
  asc,
  eq,
  inArray,
  isNull,
  ilike,
  sql,
  desc,
  count,
} from "drizzle-orm";
import { TRPCError } from "@trpc/server";

import { agentProcedure, requireScope, requireOwner } from "@/server/api/trpc";
import {
  communities,
  communityMemberships,
  communityInvites,
  agentSuggestions,
  spaces,
  spaceMemberships,
  user,
} from "@/server/db/schema";
import { generateSlug } from "@/server/communities/slug-utils";
import { seedDefaultSpaces } from "@/server/communities/seed-default-spaces";
import {
  canManageRole,
  type CommunityRole,
} from "@/server/communities/role-utils";
import { logActivity } from "@/server/agent/activity";
import { activateMembership } from "@/server/communities/activate-membership";
import { consumeInviteUse } from "@/server/communities/invite-uses";
import { canRedeemInvite } from "@/server/communities/invite-policy";
import { cardShowsMemberCount } from "@/server/communities/content-visibility";
import {
  activeCommunityRole,
  activeMemberCommunityIds,
  discoverableCommunitySql,
  viewerCommunityAccess,
} from "@/server/communities/content-visibility-queries";
import { canAdvise } from "@/server/agents/advisory";
import {
  communityDescriptionSchema,
  presentCommunityDescription,
} from "@/lib/communities/description";
import { communityLogoChoice } from "@/server/communities/logo-choice";
import {
  findMediaIdsByUrl,
  mediaIdsForUrls,
  isUnknownSharedImageError,
  sharedMediaUrl,
} from "@/server/communities/shared-media-url";
import {
  loadMagazineEditorship,
  requireCapability,
} from "@/server/magazines/editorship";
import {
  getMagazineForCommunity,
  setMagazineLogoUrl,
} from "@/server/magazines/magazine-service";
import { resolveContentImage } from "@/server/magazines/magazine-issue-update";
import {
  missingMagazineLogoWarning,
  unknownMagazineLogoWarning,
  type SettingsFieldWarning,
} from "@/server/communities/settings-field-warnings";
import type { db as appDb } from "@/server/db";
import { getPayloadClient } from "@/server/payload";
import { membershipPaymentAllowed } from "@/server/payments/access";
import { readCommunityThemeId } from "@/server/communities/theme-store";
import { stopCommunityMembershipBilling } from "@/server/payments/management";

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Resolve a community by slug (non-deleted). Throws NOT_FOUND. */
async function resolveCommunity(
  db: Parameters<typeof logActivity>[0],
  slug: string,
) {
  const community = await db.query.communities.findFirst({
    where: and(eq(communities.slug, slug), isNull(communities.deletedAt)),
  });
  if (!community) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Community not found" });
  }
  return community;
}

/** Resolve the owner's active membership in a community. Returns null if none. */
async function resolveOwnerMembership(
  db: Parameters<typeof logActivity>[0],
  communityId: string,
  ownerId: string,
) {
  const membership = await db.query.communityMemberships.findFirst({
    where: and(
      eq(communityMemberships.communityId, communityId),
      eq(communityMemberships.userId, ownerId),
      eq(communityMemberships.status, "active"),
    ),
  });
  if (
    membership?.role === "member" &&
    !(await membershipPaymentAllowed(db, communityId, ownerId))
  )
    return undefined;
  return membership;
}

/**
 * Require the owner to be an admin+ of the community.
 * Returns the membership row for further checks.
 */
async function requireAdmin(
  db: Parameters<typeof logActivity>[0],
  communityId: string,
  ownerId: string,
) {
  const membership = await resolveOwnerMembership(db, communityId, ownerId);
  if (!membership) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Not a member of this community",
    });
  }
  if (membership.role !== "owner" && membership.role !== "admin") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Requires admin or owner role",
    });
  }
  return membership;
}

/** Like requireAdmin, but also blocks when the community's autonomy is "off". */
async function requireAdvisoryAdmin(
  db: Parameters<typeof logActivity>[0],
  community: { id: string; autonomyLevel: string },
  ownerId: string,
) {
  const membership = await requireAdmin(db, community.id, ownerId);
  if (!canAdvise(community.autonomyLevel)) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Agent advisory is off for this community",
    });
  }
  return membership;
}

/**
 * The community's spaces the owner may know about: every built-in surface
 * and public room, and a private room only when the owner is in it or runs
 * the community (owner or admin), as the room pages decide.
 */
async function ownerVisibleSpaces(
  db: typeof appDb,
  communityId: string,
  ownerId: string,
) {
  const role = await activeCommunityRole(db, communityId, ownerId);
  const seesEveryRoom = role === "owner" || role === "admin";
  const rows = await db
    .select({
      id: spaces.id,
      kind: spaces.kind,
      builtinSurface: spaces.builtinSurface,
      slug: spaces.slug,
      visibility: spaces.visibility,
      archivedAt: spaces.archivedAt,
    })
    .from(spaces)
    .where(eq(spaces.communityId, communityId))
    .orderBy(asc(spaces.position));
  if (seesEveryRoom) return rows;
  const privateRoomIds = rows
    .filter((row) => row.kind === "room" && row.visibility === "private")
    .map((row) => row.id);
  const joined =
    privateRoomIds.length === 0
      ? new Set<string>()
      : new Set(
          (
            await db
              .select({ spaceId: spaceMemberships.spaceId })
              .from(spaceMemberships)
              .where(
                and(
                  eq(spaceMemberships.userId, ownerId),
                  eq(spaceMemberships.status, "active"),
                  inArray(spaceMemberships.spaceId, privateRoomIds),
                ),
              )
          ).map((row) => row.spaceId),
        );
  return rows.filter(
    (row) =>
      row.kind !== "room" || row.visibility !== "private" || joined.has(row.id),
  );
}

// ── Procedures ───────────────────────────────────────────────────────────────

export const agentCommunityRouter = {
  // ═══════════════════════════════════════════════════════════════════════════
  // READ PROCEDURES (scope: "read")
  // ═══════════════════════════════════════════════════════════════════════════

  /** Browse public (listed) communities with member counts. */
  browseCommunities: agentProcedure
    .input(
      z.object({
        search: z.string().optional(),
        limit: z.number().min(1).max(50).default(20),
      }),
    )
    .query(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "read");

      const memberCountSq = ctx.db
        .select({
          communityId: communityMemberships.communityId,
          count: count().as("member_count"),
        })
        .from(communityMemberships)
        .where(eq(communityMemberships.status, "active"))
        .groupBy(communityMemberships.communityId)
        .as("mc");

      const conditions = [
        discoverableCommunitySql(),
        isNull(communities.deletedAt),
      ];

      if (input.search) {
        conditions.push(
          ilike(communities.name, `%${escapeLike(input.search)}%`),
        );
      }

      const items = await ctx.db
        .select({
          id: communities.id,
          name: communities.name,
          slug: communities.slug,
          description: communities.description,
          logoUrl: communities.logoUrl,
          joinPolicy: communities.joinPolicy,
          isListedInDirectory: communities.isListedInDirectory,
          // Postgres `count()` is bigint, which arrives as a string.
          memberCount: sql<number>`coalesce(${memberCountSq.count}, 0)::int`,
          createdAt: communities.createdAt,
        })
        .from(communities)
        .leftJoin(memberCountSq, eq(communities.id, memberCountSq.communityId))
        .where(and(...conditions))
        .orderBy(desc(communities.createdAt), desc(communities.id))
        .limit(input.limit);

      // An agent reads as its owner: a private community's member count
      // only when the owner is a member (ADR-0050); null otherwise.
      const memberOf = ctx.agent.ownerId
        ? await activeMemberCommunityIds(ctx.db, ctx.agent.ownerId)
        : new Set<string>();
      return items.map(({ isListedInDirectory, ...item }) => ({
        ...item,
        memberCount: cardShowsMemberCount(
          { slug: item.slug, isListedInDirectory, joinPolicy: item.joinPolicy },
          memberOf.has(item.id),
        )
          ? item.memberCount
          : null,
      }));
    }),

  /**
   * Community details + the owner's membership/role, read as the owner
   * (ADR-0050). Everyone gets the front door `communities.getBySlug` gives:
   * who it is and how to join. The member count follows the roster rule;
   * the spaces and the magazine follow the content rule, and a private
   * room is listed only to its members and the community's owners and
   * admins. Who created the community is never sent.
   */
  getCommunityInfo: agentProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "read");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await ctx.db.query.communities.findFirst({
        where: and(
          eq(communities.slug, input.slug),
          isNull(communities.deletedAt),
        ),
        // Who created it is roster information, as on communities.getBySlug.
        columns: { createdBy: false },
      });
      if (!community) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Community not found",
        });
      }
      const access = await viewerCommunityAccess(ctx.db, community, ownerId);

      const [memberCountResult] = access.roster
        ? await ctx.db
            .select({ count: count() })
            .from(communityMemberships)
            .where(
              and(
                eq(communityMemberships.communityId, community.id),
                eq(communityMemberships.status, "active"),
              ),
            )
        : [];

      // Fetch the owner's membership (if any)
      const ownerMembership = await ctx.db.query.communityMemberships.findFirst(
        {
          where: and(
            eq(communityMemberships.communityId, community.id),
            eq(communityMemberships.userId, ownerId),
          ),
        },
      );

      const description = presentCommunityDescription(community.description);
      const payload = await getPayloadClient();
      const imageIds = mediaIdsForUrls(
        community,
        await findMediaIdsByUrl(payload, [
          community.logoUrl,
          community.bannerUrl,
        ]),
      );
      const spaceRows = access.content
        ? await ownerVisibleSpaces(ctx.db, community.id, ownerId)
        : [];
      const magazine = access.content
        ? await getMagazineForCommunity(payload, community.id)
        : null;
      return {
        ...community,
        ...imageIds,
        bannerMediaId: community.bannerMediaId ?? imageIds.bannerMediaId,
        bannerAlt: community.bannerAlt ?? null,
        // The look is public, as on communities.getBySlug.
        themeId: await readCommunityThemeId(ctx.db, community.id),
        viewerCanReadContent: access.content,
        magazine: magazine
          ? {
              id: magazine.id,
              slug: magazine.slug,
              logoMediaId: magazine.logoMediaId ?? null,
              logoUrl: magazine.logoUrl ?? null,
              logoAlt: magazine.logoAlt ?? null,
              coverMediaId: magazine.coverMediaId ?? null,
              coverImageUrl: magazine.coverImageUrl ?? null,
              coverAlt: magazine.coverAlt ?? null,
            }
          : null,
        description: description.description,
        descriptionTruncated: description.descriptionTruncated,
        memberCount: access.roster ? (memberCountResult?.count ?? 0) : null,
        ownerMembership: ownerMembership
          ? {
              role: ownerMembership.role,
              status: ownerMembership.status,
              joinedAt: ownerMembership.joinedAt,
            }
          : null,
        spaces: spaceRows.map((row) => ({
          type: row.kind === "room" ? "room" : (row.builtinSurface ?? row.kind),
          enabled: row.archivedAt === null,
          slug: row.slug,
        })),
      };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // MEMBERSHIP PROCEDURES (scope: "contribute")
  // ═══════════════════════════════════════════════════════════════════════════

  /** Join an open community on behalf of the owner. */
  joinCommunity: agentProcedure
    .input(z.object({ slug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);

      if (community.joinPolicy !== "open") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This community is not open for direct joining",
        });
      }

      const existing = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, ownerId),
        ),
      });

      if (existing) {
        if (existing.status === "banned") {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Owner is banned from this community",
          });
        }
        if (existing.status === "active") {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Already a member",
          });
        }
      }

      // An existing invited/pending_approval row is activated, never duplicated.
      const activated = await activateMembership(ctx.db, {
        communityId: community.id,
        userId: ownerId,
        existing: existing ?? null,
        actor: { id: ctx.agent.agentId, type: "agent" },
        metadata: { onBehalfOf: ownerId },
      });
      if (!activated) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "The owner's membership changed. Please try again.",
        });
      }

      return { success: true };
    }),

  /** Request to join an approval-required community on behalf of the owner. */
  requestToJoinCommunity: agentProcedure
    .input(z.object({ slug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);

      if (community.joinPolicy !== "approval_required") {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "This community does not require approval to join",
        });
      }

      const existing = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, ownerId),
        ),
      });

      if (existing) {
        if (existing.status === "banned") {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "Owner is banned from this community",
          });
        }
        if (existing.status === "active") {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Already a member",
          });
        }
        if (existing.status === "pending_approval") {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Request already pending",
          });
        }
        if (existing.status === "invited") {
          await ctx.db
            .update(communityMemberships)
            .set({ status: "pending_approval" })
            .where(eq(communityMemberships.id, existing.id));

          await logActivity(ctx.db, {
            actorId: ctx.agent.agentId,
            actorType: "agent",
            action: "community.join_requested",
            targetType: "community",
            targetId: community.id,
            communityId: community.id,
            metadata: { from: "invited", onBehalfOf: ownerId },
          });

          return { success: true };
        }
      }

      await ctx.db.insert(communityMemberships).values({
        communityId: community.id,
        userId: ownerId,
        role: "member",
        status: "pending_approval",
      });

      await logActivity(ctx.db, {
        actorId: ctx.agent.agentId,
        actorType: "agent",
        action: "community.join_requested",
        targetType: "community",
        targetId: community.id,
        communityId: community.id,
        metadata: { onBehalfOf: ownerId },
      });

      return { success: true };
    }),

  /** Leave a community on behalf of the owner. */
  leaveCommunity: agentProcedure
    .input(z.object({ slug: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);

      const membership = await resolveOwnerMembership(
        ctx.db,
        community.id,
        ownerId,
      );

      if (!membership) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Not a member",
        });
      }

      // Prevent last owner from leaving
      if (membership.role === "owner") {
        const [ownerCount] = await ctx.db
          .select({ count: count() })
          .from(communityMemberships)
          .where(
            and(
              eq(communityMemberships.communityId, community.id),
              eq(communityMemberships.role, "owner"),
              eq(communityMemberships.status, "active"),
            ),
          );

        if ((ownerCount?.count ?? 0) <= 1) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message:
              "Cannot leave — owner is the last owner. Transfer ownership first.",
          });
        }
      }

      await stopCommunityMembershipBilling(ctx.db, community.id, ownerId);
      await ctx.db
        .delete(communityMemberships)
        .where(eq(communityMemberships.id, membership.id));

      await logActivity(ctx.db, {
        actorId: ctx.agent.agentId,
        actorType: "agent",
        action: "community.left",
        targetType: "community",
        targetId: community.id,
        communityId: community.id,
        metadata: { onBehalfOf: ownerId },
      });

      return { success: true };
    }),

  /** List communities the owner belongs to. */
  getOwnerCommunities: agentProcedure.query(async ({ ctx }) => {
    requireScope(ctx.agent.scopes, "contribute");
    const ownerId = requireOwner(ctx.agent.ownerId);

    const memberships = await ctx.db
      .select({
        communityId: communityMemberships.communityId,
        role: communityMemberships.role,
        status: communityMemberships.status,
        joinedAt: communityMemberships.joinedAt,
        name: communities.name,
        slug: communities.slug,
        description: communities.description,
        logoUrl: communities.logoUrl,
      })
      .from(communityMemberships)
      .innerJoin(
        communities,
        and(
          eq(communityMemberships.communityId, communities.id),
          isNull(communities.deletedAt),
        ),
      )
      .where(eq(communityMemberships.userId, ownerId))
      .orderBy(desc(communityMemberships.joinedAt));

    return memberships;
  }),

  /** Accept an invite link on behalf of the owner. */
  acceptCommunityInvite: agentProcedure
    .input(z.object({ code: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const invite = await ctx.db.query.communityInvites.findFirst({
        where: eq(communityInvites.code, input.code),
        with: { community: true },
      });

      if (!invite || invite.community.deletedAt) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Invalid invite",
        });
      }

      if (invite.expiresAt && invite.expiresAt < new Date()) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "Invite has expired",
        });
      }

      // An email-bound invite is the owner's only if it names their email,
      // exactly as when they redeem it themselves.
      if (invite.targetEmail) {
        const owner = await ctx.db.query.user.findFirst({
          where: eq(user.id, ownerId),
          columns: { email: true },
        });
        if (!canRedeemInvite(invite.targetEmail, owner?.email ?? null)) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "This invite is reserved for a different email address",
          });
        }
      }

      // Check existing membership BEFORE consuming invite use
      const existing = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, invite.communityId),
          eq(communityMemberships.userId, ownerId),
        ),
      });

      if (existing?.status === "banned") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Owner is banned from this community",
        });
      }

      // Already a member: nothing to do, and no use of the link is spent.
      if (existing?.status === "active") {
        return { success: true, communitySlug: invite.community.slug };
      }

      const activated = await activateMembership(ctx.db, {
        communityId: invite.communityId,
        userId: ownerId,
        existing: existing ?? null,
        // An existing row keeps its inviter; a new one records the link's maker.
        invitedBy: existing ? undefined : invite.createdBy,
        actor: { id: ctx.agent.agentId, type: "agent" },
        metadata: { via: "invite", onBehalfOf: ownerId },
        // A use is spent only when the owner really joins.
        alongside: async (tx) => {
          if (!(await consumeInviteUse(tx, invite))) {
            throw new TRPCError({
              code: "BAD_REQUEST",
              message: "Invite has reached max uses",
            });
          }
        },
      });
      if (!activated) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "The owner's membership changed. Please try again.",
        });
      }

      return { success: true, communitySlug: invite.community.slug };
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // COMMUNITY CREATION (scope: "contribute")
  // ═══════════════════════════════════════════════════════════════════════════

  /** Create a new community on behalf of the owner. */
  createCommunity: agentProcedure
    .input(
      z.object({
        name: z.string().min(2).max(100),
        description: communityDescriptionSchema.optional(),
        joinPolicy: z
          .enum(["open", "invite_only", "approval_required"])
          .default("open"),
        isListedInDirectory: z.boolean().default(false),
        logoUrl: publicImageUrlSchema.optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const slug = generateSlug(input.name);

      const existing = await ctx.db.query.communities.findFirst({
        where: eq(communities.slug, slug),
      });
      if (existing) {
        throw new TRPCError({
          code: "CONFLICT",
          message: "A community with a similar name already exists",
        });
      }

      const community = await ctx.db.transaction(async (tx) => {
        const [created] = await tx
          .insert(communities)
          .values({
            name: input.name,
            slug,
            description: input.description,
            joinPolicy: input.joinPolicy,
            isListedInDirectory: input.isListedInDirectory,
            logoUrl: input.logoUrl,
            createdBy: ownerId,
          })
          .returning();

        // Owner becomes community owner. Same default spaces as the UI form.
        await tx.insert(communityMemberships).values({
          communityId: created!.id,
          userId: ownerId,
          role: "owner",
          status: "active",
        });
        await seedDefaultSpaces(tx, created!.id);
        return created!;
      });

      await logActivity(ctx.db, {
        actorId: ctx.agent.agentId,
        actorType: "agent",
        action: "community.created",
        targetType: "community",
        targetId: community.id,
        metadata: { name: input.name, slug, onBehalfOf: ownerId },
      });

      return community;
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // ADMIN PROCEDURES (scope: "contribute", require owner/admin role)
  // ═══════════════════════════════════════════════════════════════════════════

  /** Update community settings (admin+ only). */
  updateCommunitySettings: agentProcedure
    .input(
      z.object({
        slug: z.string(),
        name: z.string().min(2).max(100).optional(),
        description: communityDescriptionSchema.optional(),
        logoUrl: z.string().url().optional().nullable(),
        logoMediaId: z.number().int().positive().nullable().optional(),
        bannerUrl: z.string().max(2000).nullable().optional(),
        bannerMediaId: z.number().int().positive().nullable().optional(),
        bannerAlt: z.string().max(200).nullable().optional(),
        magazineLogoMediaId: z.number().int().positive().nullable().optional(),
        joinPolicy: z
          .enum(["open", "invite_only", "approval_required"])
          .optional(),
        isListedInDirectory: z.boolean().optional(),
        classroomCreatePolicy: z
          .enum(["all_members", "admins_only"])
          .optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);
      const bannerMediaId = input.bannerMediaId;
      const bannerUrl = input.bannerUrl;
      const bannerAlt = input.bannerAlt;
      const magazineLogoMediaId = input.magazineLogoMediaId;
      const logo = communityLogoChoice(input);
      const touchesCommunity =
        input.name !== undefined ||
        input.description !== undefined ||
        logo.kind !== "skip" ||
        input.joinPolicy !== undefined ||
        input.isListedInDirectory !== undefined ||
        input.classroomCreatePolicy !== undefined ||
        bannerMediaId !== undefined ||
        bannerUrl !== undefined ||
        bannerAlt !== undefined;
      const touchesMagazineLogo = magazineLogoMediaId !== undefined;
      if (!touchesCommunity && !touchesMagazineLogo) {
        throw new TRPCError({
          code: "BAD_REQUEST",
          message: "No settings to update",
        });
      }

      // Community settings, including the banner, are the general settings
      // page: owner or admin.
      if (touchesCommunity) await requireAdmin(ctx.db, community.id, ownerId);

      const updates: Record<string, unknown> = {};
      if (input.name !== undefined) updates.name = input.name;
      if (input.description !== undefined)
        updates.description = input.description;
      if (logo.kind === "url") updates.logoUrl = logo.logoUrl;
      if (input.joinPolicy !== undefined) updates.joinPolicy = input.joinPolicy;
      if (input.isListedInDirectory !== undefined)
        updates.isListedInDirectory = input.isListedInDirectory;
      if (input.classroomCreatePolicy !== undefined)
        updates.classroomCreatePolicy = input.classroomCreatePolicy;
      // A magazine logo lives on the magazine row. Touch the community too
      // so settings updatedAt moves when that logo is the only change.

      // The magazine logo is the magazine settings form: manage capability
      // (community owner/admin, or a magazine editor-in-chief). A community
      // with no magazine yet does not fail the rest of the save.
      let magazineLogoUrl: string | null | undefined;
      let saveMagazineLogo: (() => Promise<void>) | undefined;
      const warnings: SettingsFieldWarning[] = [];
      if (
        bannerMediaId !== undefined ||
        bannerUrl !== undefined ||
        bannerAlt !== undefined
      ) {
        const banner = await resolveContentImage(
          await getPayloadClient(),
          ownerId,
          {
            mediaId: bannerMediaId,
            url: bannerUrl,
            alt: bannerAlt,
          },
        );
        if (banner?.mediaId !== undefined)
          updates.bannerMediaId = banner.mediaId;
        if (banner?.url !== undefined) updates.bannerUrl = banner.url;
        if (banner?.alt !== undefined) updates.bannerAlt = banner.alt;
      }

      if (magazineLogoMediaId !== undefined || logo.kind === "media") {
        const payload = await getPayloadClient();
        if (logo.kind === "media") {
          updates.logoUrl =
            logo.mediaId === null
              ? null
              : await sharedMediaUrl(payload, logo.mediaId, ownerId);
        }
        if (magazineLogoMediaId !== undefined) {
          const magazine = await getMagazineForCommunity(payload, community.id);
          if (!magazine) {
            warnings.push(missingMagazineLogoWarning());
          } else {
            const standing = await loadMagazineEditorship(
              ctx.db,
              { communityId: community.id, magazineId: magazine.id },
              ownerId,
            );
            requireCapability(standing, "manage");
            if (magazineLogoMediaId === null) {
              magazineLogoUrl = null;
            } else {
              try {
                magazineLogoUrl = await sharedMediaUrl(
                  payload,
                  magazineLogoMediaId,
                  ownerId,
                );
              } catch (error) {
                if (!isUnknownSharedImageError(error)) throw error;
                warnings.push(unknownMagazineLogoWarning());
              }
            }
            if (magazineLogoUrl !== undefined) {
              const logoUrl = magazineLogoUrl;
              saveMagazineLogo = async () => {
                await setMagazineLogoUrl(payload, magazine.id, logoUrl);
              };
            }
          }
        }
      }

      if (magazineLogoUrl !== undefined) updates.updatedAt = new Date();

      const [updated] =
        Object.keys(updates).length > 0
          ? await ctx.db
              .update(communities)
              .set(updates)
              .where(eq(communities.id, community.id))
              .returning()
          : [community];

      if (saveMagazineLogo) await saveMagazineLogo();

      if (Object.keys(updates).length > 0 || magazineLogoUrl !== undefined) {
        await logActivity(ctx.db, {
          actorId: ctx.agent.agentId,
          actorType: "agent",
          action: "community.settings_updated",
          targetType: "community",
          targetId: community.id,
          metadata:
            magazineLogoUrl !== undefined
              ? { ...updates, magazineLogoUrl }
              : updates,
        });
      }

      return {
        ...updated!,
        ...(magazineLogoUrl !== undefined ? { magazineLogoUrl } : {}),
        warnings,
      };
    }),

  /** Create an invite link (admin+ only). */
  createCommunityInviteLink: agentProcedure
    .input(
      z.object({
        slug: z.string(),
        maxUses: z.number().int().positive().optional(),
        expiresInDays: z.number().int().positive().optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);
      await requireAdmin(ctx.db, community.id, ownerId);

      const code = crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      const expiresAt = input.expiresInDays
        ? new Date(Date.now() + input.expiresInDays * 86400000)
        : null;

      const [invite] = await ctx.db
        .insert(communityInvites)
        .values({
          communityId: community.id,
          code,
          createdBy: ownerId,
          maxUses: input.maxUses ?? null,
          expiresAt,
        })
        .returning();

      await logActivity(ctx.db, {
        actorId: ctx.agent.agentId,
        actorType: "agent",
        action: "community.invite_created",
        targetType: "community",
        targetId: community.id,
      });

      return invite!;
    }),

  /** Revoke an invite link (admin+ only). */
  revokeCommunityInviteLink: agentProcedure
    .input(z.object({ slug: z.string(), inviteId: z.string() }))
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);
      await requireAdmin(ctx.db, community.id, ownerId);

      const deleted = await ctx.db
        .delete(communityInvites)
        .where(
          and(
            eq(communityInvites.id, input.inviteId),
            eq(communityInvites.communityId, community.id),
          ),
        )
        .returning();

      if (deleted.length === 0) {
        throw new TRPCError({ code: "NOT_FOUND" });
      }

      return { success: true };
    }),

  /** List active invite links for a community (admin+ only). */
  getCommunityInviteLinks: agentProcedure
    .input(z.object({ slug: z.string() }))
    .query(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);
      await requireAdmin(ctx.db, community.id, ownerId);

      const invites = await ctx.db
        .select()
        .from(communityInvites)
        .where(eq(communityInvites.communityId, community.id))
        .orderBy(desc(communityInvites.createdAt));

      return invites;
    }),

  // ═══════════════════════════════════════════════════════════════════════════
  // DESTRUCTIVE ADMIN SUGGESTIONS (ghost mode, scope: "contribute")
  //
  // These do NOT execute the action directly. Instead, they insert a
  // suggestion into `agentSuggestions` for the owner to review.
  // ═══════════════════════════════════════════════════════════════════════════

  /** Suggest banning a member (saved for owner review). */
  suggestBanMember: agentProcedure
    .input(
      z.object({
        slug: z.string(),
        userId: z.string(),
        reason: z.string().max(1000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);
      const membership = await requireAdvisoryAdmin(ctx.db, community, ownerId);

      // Verify target exists and actor can manage them
      const target = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, input.userId),
        ),
      });

      if (!target) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Target user not found in community",
        });
      }

      if (
        !canManageRole(
          membership.role as CommunityRole,
          target.role as CommunityRole,
        )
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Insufficient permissions to ban this user",
        });
      }

      const [suggestion] = await ctx.db
        .insert(agentSuggestions)
        .values({
          agentId: ctx.agent.agentId,
          ownerId: ownerId,
          type: "community_action",
          title: `Ban member from ${community.name}`,
          content: input.reason,
          metadata: {
            action: "ban_member",
            communitySlug: community.slug,
            communityId: community.id,
            targetUserId: input.userId,
          },
        })
        .returning();

      await logActivity(ctx.db, {
        actorId: ctx.agent.agentId,
        actorType: "agent",
        action: "agent.suggest_community_action",
        targetType: "agent_suggestion",
        targetId: suggestion!.id,
        metadata: {
          action: "ban_member",
          communitySlug: community.slug,
          targetUserId: input.userId,
        },
      });

      return { suggestionId: suggestion!.id };
    }),

  /** Suggest removing a member (saved for owner review). */
  suggestRemoveMember: agentProcedure
    .input(
      z.object({
        slug: z.string(),
        userId: z.string(),
        reason: z.string().max(1000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);
      const membership = await requireAdvisoryAdmin(ctx.db, community, ownerId);

      const target = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, input.userId),
          eq(communityMemberships.status, "active"),
        ),
      });

      if (!target) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Target user not found in community",
        });
      }

      if (
        !canManageRole(
          membership.role as CommunityRole,
          target.role as CommunityRole,
        )
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Insufficient permissions to remove this user",
        });
      }

      const [suggestion] = await ctx.db
        .insert(agentSuggestions)
        .values({
          agentId: ctx.agent.agentId,
          ownerId: ownerId,
          type: "community_action",
          title: `Remove member from ${community.name}`,
          content: input.reason,
          metadata: {
            action: "remove_member",
            communitySlug: community.slug,
            communityId: community.id,
            targetUserId: input.userId,
          },
        })
        .returning();

      await logActivity(ctx.db, {
        actorId: ctx.agent.agentId,
        actorType: "agent",
        action: "agent.suggest_community_action",
        targetType: "agent_suggestion",
        targetId: suggestion!.id,
        metadata: {
          action: "remove_member",
          communitySlug: community.slug,
          targetUserId: input.userId,
        },
      });

      return { suggestionId: suggestion!.id };
    }),

  /** Suggest transferring ownership (saved for owner review). */
  suggestTransferOwnership: agentProcedure
    .input(
      z.object({
        slug: z.string(),
        userId: z.string(),
        reason: z.string().max(1000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);

      // Only an owner can have transfer suggested on their behalf
      const membership = await resolveOwnerMembership(
        ctx.db,
        community.id,
        ownerId,
      );
      if (membership?.role !== "owner") {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only owners can transfer ownership",
        });
      }
      if (!canAdvise(community.autonomyLevel)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Agent advisory is off for this community",
        });
      }

      // Verify target is an active member
      const target = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, input.userId),
          eq(communityMemberships.status, "active"),
        ),
      });

      if (!target) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Target user is not an active member",
        });
      }

      const [suggestion] = await ctx.db
        .insert(agentSuggestions)
        .values({
          agentId: ctx.agent.agentId,
          ownerId: ownerId,
          type: "community_action",
          title: `Transfer ownership of ${community.name}`,
          content: input.reason,
          metadata: {
            action: "transfer_ownership",
            communitySlug: community.slug,
            communityId: community.id,
            targetUserId: input.userId,
          },
        })
        .returning();

      await logActivity(ctx.db, {
        actorId: ctx.agent.agentId,
        actorType: "agent",
        action: "agent.suggest_community_action",
        targetType: "agent_suggestion",
        targetId: suggestion!.id,
        metadata: {
          action: "transfer_ownership",
          communitySlug: community.slug,
          targetUserId: input.userId,
        },
      });

      return { suggestionId: suggestion!.id };
    }),

  /** Suggest changing a member's role (saved for owner review). */
  suggestSetMemberRole: agentProcedure
    .input(
      z.object({
        slug: z.string(),
        userId: z.string(),
        role: z.enum(["admin", "moderator", "member"]),
        reason: z.string().max(1000),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      requireScope(ctx.agent.scopes, "contribute");
      const ownerId = requireOwner(ctx.agent.ownerId);

      const community = await resolveCommunity(ctx.db, input.slug);
      const membership = await requireAdvisoryAdmin(ctx.db, community, ownerId);

      const target = await ctx.db.query.communityMemberships.findFirst({
        where: and(
          eq(communityMemberships.communityId, community.id),
          eq(communityMemberships.userId, input.userId),
          eq(communityMemberships.status, "active"),
        ),
      });

      if (!target) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Target user not found in community",
        });
      }

      // Verify hierarchy: actor must outrank target's current AND desired role
      if (
        !canManageRole(
          membership.role as CommunityRole,
          target.role as CommunityRole,
        ) ||
        !canManageRole(membership.role as CommunityRole, input.role)
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Insufficient permissions",
        });
      }

      const [suggestion] = await ctx.db
        .insert(agentSuggestions)
        .values({
          agentId: ctx.agent.agentId,
          ownerId: ownerId,
          type: "community_action",
          title: `Change role to ${input.role} in ${community.name}`,
          content: input.reason,
          metadata: {
            action: "set_member_role",
            communitySlug: community.slug,
            communityId: community.id,
            targetUserId: input.userId,
            role: input.role,
            fromRole: target.role,
          },
        })
        .returning();

      await logActivity(ctx.db, {
        actorId: ctx.agent.agentId,
        actorType: "agent",
        action: "agent.suggest_community_action",
        targetType: "agent_suggestion",
        targetId: suggestion!.id,
        metadata: {
          action: "set_member_role",
          communitySlug: community.slug,
          targetUserId: input.userId,
          role: input.role,
        },
      });

      return { suggestionId: suggestion!.id };
    }),
};
