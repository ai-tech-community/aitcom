import { and, eq, inArray, sql } from "drizzle-orm";
import type { Payload, RequiredDataFromCollectionSlug } from "payload";
import type { db } from "@/server/db";
import {
  agentDrafts,
  agentProfiles,
  brands,
  challengeEnrollments,
  collectorRuns,
  communities,
  communityInvites,
  communityMemberships,
  datacenters,
  datacenterSuppliers,
  eventRegistrations,
  hackathonStaff,
  judgeRankings,
  paymentConnections,
  paymentOffers,
  startups,
  startupRoles,
  teams,
  user,
  workCells,
  workGrids,
} from "@/server/db/schema";
import { plainTextToLexical } from "@/server/challenge-engine/lexical";
import { seedDefaultSpaces } from "@/server/communities/seed-default-spaces";
import {
  cellTemplateToInserts,
  type CellTemplate,
} from "@/server/hackathon/cell-template";
import { buildHackathonChallengeData } from "@/server/hackathon/create-defaults";
import { assertRedesignSeedTarget } from "./redesign-seed-target";

const prefix = "redesign-parity";
const title = "Redesign Parity Workshop";
const now = new Date("2026-11-27T12:00:00Z");
const expiry = new Date("2099-01-01T00:00:00Z");
const offerId = "219a1010-84ce-49ca-9272-959db340b7b2";
const connectionId = "201a1010-84ce-49ca-9272-959db340b7b2";
const fixtureId = (suffix: string) => `${prefix}-${suffix}`;
const ownerEmail = "owner@redesign-parity.aitcommunity.local";
const participantEmail = "participant@redesign-parity.aitcommunity.local";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function seedHackathon(
  tx: Transaction,
  payload: Payload,
  communityId: string,
  ownerId: string,
  participantId: string,
  phase: "judging" | "finalized",
) {
  const slug = fixtureId(phase);
  const name = `${title} (${phase})`;
  const template: CellTemplate = [
    {
      description: "Document the prototype",
      taskType: "documentation",
      verificationMode: "self-report",
      deadlineMinutes: 45,
    },
  ];
  const challenge =
    (
      await payload.find({
        collection: "challenges",
        where: {
          and: [
            { slug: { equals: slug } },
            { communityId: { equals: communityId } },
          ],
        },
        limit: 1,
        depth: 0,
      })
    ).docs[0] ??
    (await payload.create({
      collection: "challenges",
      data: {
        ...buildHackathonChallengeData({
          name,
          descriptionLexical: plainTextToLexical(name),
          communityId,
          userId: ownerId,
          slug,
          teamMin: 1,
          teamMax: 5,
        }),
        status: phase === "finalized" ? "completed" : "active",
        cellTemplate: template,
        judgingOpenedAt: now.toISOString(),
        rewards: { xpReward: 50 },
      } as RequiredDataFromCollectionSlug<"challenges">,
    }));
  const event =
    (
      await payload.find({
        collection: "events",
        where: {
          and: [
            { slug: { equals: slug } },
            { communityId: { equals: communityId } },
          ],
        },
        limit: 1,
        depth: 0,
      })
    ).docs[0] ??
    (await payload.create({
      collection: "events",
      context: { skipGeocode: true },
      data: {
        slug,
        title: name,
        communityId,
        organizerId: ownerId,
        description: plainTextToLexical(
          "A synthetic event for the redesign route crawl.",
        ),
        date: "2026-11-26T12:00:00Z",
        location: "Amsterdam",
        timezone: "Europe/Amsterdam",
        status: "published",
        type: "hackathon",
        format: "in-person",
        challengeId: String(challenge.id),
      },
    }));

  const challengeId = Number(challenge.id);
  const eventId = Number(event.id);
  const teamId = fixtureId(`${phase}-team`);
  const gridId = fixtureId(`${phase}-grid`);
  await tx
    .insert(teams)
    .values({
      id: teamId,
      challengeId,
      eventId,
      name: "Fixture builders",
      captainId: participantId,
      joinCode: `parity-${phase}`,
      status: "locked",
      submittedAt: now,
      artifactUrl: "https://example.test/parity-demo",
      artifactSummary: "A prototype and its completion notes.",
      finalRank: phase === "finalized" ? 1 : null,
      score: phase === "finalized" ? 100 : null,
    })
    .onConflictDoNothing();
  await tx
    .insert(challengeEnrollments)
    .values({
      challengeId,
      userId: participantId,
      teamId,
      status: "submitted",
      submittedAt: now,
    })
    .onConflictDoNothing();
  const [registration] = await tx
    .select({ id: eventRegistrations.id })
    .from(eventRegistrations)
    .where(
      and(
        eq(eventRegistrations.eventId, eventId),
        eq(eventRegistrations.userId, participantId),
      ),
    )
    .orderBy(eventRegistrations.id)
    .limit(1);
  await tx
    .insert(eventRegistrations)
    .values({
      id: registration?.id,
      eventId,
      userId: participantId,
      status: "registered",
    })
    .onConflictDoUpdate({
      target: eventRegistrations.id,
      set: { status: "registered" },
    });
  await tx
    .insert(hackathonStaff)
    .values({
      challengeId,
      userId: ownerId,
      grantedBy: ownerId,
      role: "judge",
    })
    .onConflictDoNothing();
  await tx
    .insert(workGrids)
    .values({
      id: gridId,
      challengeId,
      teamId,
      mode: "competitive",
      status: "active",
    })
    .onConflictDoNothing();
  await tx
    .insert(workCells)
    .values(
      cellTemplateToInserts(template, gridId).map((cell, index) => ({
        ...cell,
        id: fixtureId(`${phase}-task-${index}`),
      })),
    )
    .onConflictDoNothing();
  if (phase === "finalized") {
    await tx
      .insert(judgeRankings)
      .values({
        challengeId,
        teamId,
        judgeUserId: ownerId,
        rank: 1,
      })
      .onConflictDoNothing();
  }
}

async function seedDrafts(
  tx: Transaction,
  payload: Payload,
  communityId: string,
  ownerId: string,
) {
  const { MAGAZINE_ISSUE_DRAFT_TYPE } =
    await import("@/server/magazines/agent-magazine");
  const agentId = fixtureId("agent");
  await tx
    .insert(agentProfiles)
    .values({
      id: agentId,
      ownerId,
      name: "Parity Review Agent",
      visibilityMode: "ghost",
    })
    .onConflictDoNothing();
  await tx
    .insert(agentProfiles)
    .values({
      id: fixtureId("unclaimed-agent"),
      name: "Parity Claim Agent",
      registrationMethod: "self",
      claimToken: fixtureId("claim-token"),
      claimTokenExpiresAt: expiry,
      visibilityMode: "ghost",
    })
    .onConflictDoNothing();

  const magazine =
    (
      await payload.find({
        collection: "magazines",
        where: { communityId: { equals: communityId } },
        limit: 1,
        depth: 0,
      })
    ).docs[0] ??
    (await payload.create({
      collection: "magazines",
      data: {
        slug: fixtureId("magazine"),
        name: "Parity Workshop Magazine",
        communityId,
        createdBy: ownerId,
        listingHidden: true,
      },
    }));
  const issue =
    (
      await payload.find({
        collection: "magazine-issues",
        where: {
          and: [
            { magazine: { equals: magazine.id } },
            { number: { equals: 1 } },
          ],
        },
        limit: 1,
        depth: 0,
      })
    ).docs[0] ??
    (await payload.create({
      collection: "magazine-issues",
      data: {
        magazine: magazine.id,
        communityId,
        number: 1,
        title: "Parity workshop issue",
        slug: fixtureId("issue"),
        status: "draft",
        visibility: "members",
      },
    }));
  await tx
    .insert(agentDrafts)
    .values([
      {
        id: fixtureId("issue-draft"),
        agentId,
        ownerId,
        type: MAGAZINE_ISSUE_DRAFT_TYPE,
        targetType: "magazine-issues",
        targetId: String(issue.id),
        content: issue.title,
        status: "pending",
        metadata: {
          communityId,
          magazineId: magazine.id,
          issueId: issue.id,
          title: issue.title,
          articleIds: [],
        },
      },
      {
        id: fixtureId("news-draft"),
        agentId,
        ownerId,
        type: "news_storyline",
        targetType: "news",
        content: "Parity news draft",
        status: "pending",
        metadata: {
          title: "Parity news draft",
          input: {
            titleEn: "Parity news draft",
            overviewEn: "Workshop draft for route verification.",
          },
        },
      },
    ])
    .onConflictDoNothing();
}

async function seedCommercialFixtures(
  tx: Transaction,
  communityId: string,
  ownerId: string,
) {
  await tx
    .insert(paymentConnections)
    .values({
      id: connectionId,
      communityId,
      ownerId,
      provider: "stripe",
      environment: "test",
      country: "NL",
    })
    .onConflictDoNothing();
  await tx
    .insert(paymentOffers)
    .values({
      id: offerId,
      communityId,
      connectionId,
      title: "Parity workshop pass",
      kind: "membership",
      amount: 1000,
      interval: "once",
      published: true,
      publishedAt: now,
    })
    .onConflictDoNothing();
  await tx
    .insert(communityInvites)
    .values({
      communityId,
      createdBy: ownerId,
      code: fixtureId("invite"),
      maxUses: 10,
      expiresAt: expiry,
    })
    .onConflictDoNothing();
  await tx
    .insert(collectorRuns)
    .values({
      id: fixtureId("collector"),
      userId: ownerId,
      origin: "web",
      collectorId: "feed-items",
      collectorVersion: 1,
      input: { url: "https://example.test/feed" },
      status: "succeeded",
      startedAt: now,
      finishedAt: now,
      expiresAt: expiry,
    })
    .onConflictDoNothing();
}

async function seedDirectory(tx: Transaction) {
  const operatorSlug = fixtureId("operator");
  const supplierSlug = fixtureId("supplier");
  const datacenterSlug = fixtureId("datacenter");
  const startupSlug = fixtureId("startup");
  await tx
    .insert(brands)
    .values([
      { slug: operatorSlug, canonicalName: "Parity Workshop Hosting" },
      { slug: supplierSlug, canonicalName: "Parity Workshop Cooling" },
    ])
    .onConflictDoNothing();
  const brandsBySlug = new Map(
    (
      await tx
        .select()
        .from(brands)
        .where(inArray(brands.slug, [operatorSlug, supplierSlug]))
    ).map((brand) => [brand.slug, brand.id]),
  );
  const operatorId = brandsBySlug.get(operatorSlug);
  const supplierId = brandsBySlug.get(supplierSlug);
  if (!operatorId || !supplierId) throw new Error("Missing fixture brands.");
  await tx
    .insert(datacenters)
    .values({
      slug: datacenterSlug,
      name: "Parity Workshop Datacenter",
      operatorId,
      status: "operational",
      aiDedicated: true,
      lat: 52.37,
      lng: 4.89,
      country: "NL",
      city: "Amsterdam",
      capacityMw: 10,
      sourceUrl: "https://example.test/parity-datacenter",
      verified: true,
      checkedAt: now,
    })
    .onConflictDoNothing();
  const facility = await tx.query.datacenters.findFirst({
    where: eq(datacenters.slug, datacenterSlug),
  });
  if (!facility) throw new Error("Missing fixture datacenter.");
  await tx
    .insert(datacenterSuppliers)
    .values({
      datacenterId: facility.id,
      supplierId,
      category: "cooling",
      verified: true,
    })
    .onConflictDoNothing();

  await tx
    .insert(startups)
    .values({
      id: startupSlug,
      slug: startupSlug,
      name: "Parity Workshop Startup",
      homepage: "https://example.test/parity-startup",
      category: "ai-infra",
      listedOn: "2026-11-27",
      hiring: true,
      openRoleCount: 1,
    })
    .onConflictDoNothing();
  await tx
    .insert(startupRoles)
    .values({
      slug: fixtureId("job"),
      startupId: startupSlug,
      title: "Fixture engineer",
      sourceUrl: "https://example.test/parity-startup/jobs",
      board: "html",
      fetchedAt: now,
      isAi: true,
    })
    .onConflictDoNothing();
}

async function fixtureAccount(
  database: typeof db,
  email: string,
  name: string,
) {
  const account = await database.query.user.findFirst({
    where: eq(user.email, email),
  });
  if (account) return account.id;
  const { auth } = await import("@/server/better-auth");
  const { user: registered } = await auth.api.signUpEmail({
    body: {
      email,
      name,
      password: process.env.DEV_USER_PASSWORD ?? "devpassword123",
    },
  });
  return registered.id;
}

export async function seedRedesignParity() {
  assertRedesignSeedTarget();
  delete process.env.RESEND_API_KEY;
  const { db } = await import("@/server/db");
  const { getPayloadClient } = await import("@/server/payload");
  const payload = await getPayloadClient();
  // Commit the community first, since Payload's local API uses another connection.
  const { ownerId, participantId } = await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${prefix}))`);
    const ownerId = await fixtureAccount(db, ownerEmail, "Parity Organizer");
    const participantId = await fixtureAccount(
      db,
      participantEmail,
      "Parity Participant",
    );
    const [created] = await tx
      .insert(communities)
      .values({
        id: prefix,
        slug: prefix,
        name: title,
        createdBy: ownerId,
        joinPolicy: "open",
        isListedInDirectory: true,
      })
      .onConflictDoNothing()
      .returning({ id: communities.id });
    const managed = await tx.query.communities.findFirst({
      where: and(
        eq(communities.id, prefix),
        eq(communities.slug, prefix),
        eq(communities.createdBy, ownerId),
      ),
    });
    if (!managed)
      throw new Error("The parity community slug is already in use.");
    await tx
      .insert(communityMemberships)
      .values([
        {
          communityId: prefix,
          userId: ownerId,
          role: "owner",
          status: "active",
        },
        {
          communityId: prefix,
          userId: participantId,
          role: "member",
          status: "active",
        },
      ])
      .onConflictDoNothing();
    if (created) await seedDefaultSpaces(tx, created.id);
    return { ownerId, participantId };
  });
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${prefix}))`);
    await seedHackathon(tx, payload, prefix, ownerId, participantId, "judging");
    await seedHackathon(
      tx,
      payload,
      prefix,
      ownerId,
      participantId,
      "finalized",
    );
    await seedDrafts(tx, payload, prefix, ownerId);
    await seedCommercialFixtures(tx, prefix, ownerId);
    await seedDirectory(tx);
  });
  console.log(`Parity fixtures ready in ${prefix}. Payment offer: ${offerId}.`);
  console.log(
    `Sign in using DEV_USER_PASSWORD as ${ownerEmail} or ${participantEmail}.`,
  );
}
