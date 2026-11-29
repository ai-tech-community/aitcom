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
  magazineStaff,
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

/** Repair the credential as the demo seed does for paper-kite. */
async function ensureParityContributor(
  database: typeof db,
  magazineId: number,
  password: string,
): Promise<string> {
  const { auth } = await import("@/server/better-auth");
  const contributorId = await fixtureAccount(
    database,
    participantEmail,
    "Parity Participant",
  );
  const authContext = await auth.$context;
  const accounts =
    await authContext.internalAdapter.findAccounts(contributorId);
  const credential = accounts.find(
    (account) => account.providerId === "credential",
  );
  if (!credential) {
    await authContext.internalAdapter.linkAccount({
      userId: contributorId,
      accountId: contributorId,
      providerId: "credential",
      password: await authContext.password.hash(password),
    });
  } else if (
    !credential.password ||
    !(await authContext.password.verify({
      hash: credential.password,
      password,
    }))
  ) {
    await authContext.internalAdapter.updatePassword(
      contributorId,
      await authContext.password.hash(password),
    );
  }
  await database
    .insert(magazineStaff)
    .values({
      magazineId,
      communityId: prefix,
      userId: contributorId,
      role: "contributor",
    })
    .onConflictDoNothing();
  return contributorId;
}

/** Seed a contributor hand-in and a published issue through the magazine workflows. */
export async function seedRedesignMagazineParity({
  publicIssue = false,
}: { publicIssue?: boolean } = {}) {
  assertRedesignSeedTarget();
  delete process.env.RESEND_API_KEY;
  const { getPayloadClient } = await import("@/server/payload");
  const { db } = await import("@/server/db");
  const { auth } = await import("@/server/better-auth");
  const { articlesRouter } = await import("@/server/api/routers/articles");
  const { magazinesRouter } = await import("@/server/api/routers/magazines");
  const { createTRPCContext } = await import("@/server/api/trpc");
  const { articleBodyToLexical } =
    await import("@/server/magazines/agent-article-body");

  const payload = await getPayloadClient();
  const [magazine] = (
    await payload.find({
      collection: "magazines",
      where: {
        and: [
          { slug: { equals: fixtureId("magazine") } },
          { communityId: { equals: prefix } },
        ],
      },
      depth: 0,
      limit: 1,
    })
  ).docs;
  if (!magazine) throw new Error("Seed the redesign parity workshop first.");

  const issueTitle = publicIssue
    ? "Notes from the workshop"
    : "Workbench field notes";
  const issueSlug = publicIssue
    ? "notes-from-the-workshop"
    : "workbench-field-notes";
  const [draftIssue] = (
    await payload.find({
      collection: "magazine-issues",
      where: {
        and: [
          { magazine: { equals: magazine.id } },
          { slug: { equals: issueSlug } },
        ],
      },
      depth: 0,
      limit: 1,
    })
  ).docs;
  const password = process.env.DEV_USER_PASSWORD ?? "devpassword123";
  const fixtureContext = async (email: string) => {
    const response = await auth.api.signInEmail({
      body: { email, password },
      asResponse: true,
    });
    const cookies = response.headers.getSetCookie();
    if (!cookies.length)
      throw new Error(`Could not sign in as ${email} (${response.status}).`);
    const headers = new Headers({
      cookie: cookies.map((cookie) => cookie.split(";", 1)[0]).join("; "),
    });
    return createTRPCContext({ headers });
  };

  const findArticle = async (slug: string) => {
    const [existing] = (
      await payload.find({
        collection: "articles",
        where: {
          and: [
            { magazine: { equals: magazine.id } },
            { slug: { equals: slug } },
          ],
        },
        draft: true,
        depth: 0,
        limit: 1,
      })
    ).docs;
    return existing;
  };

  const contributorId = await ensureParityContributor(
    db,
    magazine.id,
    password,
  );
  const pendingSlug = "a-field-guide-to-sharing-tools";
  const submitted = await findArticle(pendingSlug);
  if (
    submitted &&
    (submitted.authorId !== contributorId ||
      submitted.status !== "draft" ||
      submitted.magazineIssue)
  ) {
    throw new Error("The pending review fixture slug is already in use.");
  }
  if (submitted?.reviewStatus !== "pending_review") {
    const contributor = articlesRouter.createCaller(
      await fixtureContext(participantEmail),
    );
    // Restore this dedicated fixture if a previous verification decided it.
    const pending = submitted
      ? await payload.update({
          collection: "articles",
          id: submitted.id,
          data: { reviewStatus: null, reviewNote: null },
        })
      : await contributor.create({
          slug: pendingSlug,
          title: "A field guide to sharing tools",
          type: "article",
          magazineId: magazine.id,
          content: articleBodyToLexical(
            [
              "On the first Thursday of each month, neighbors bring tools to the workshop. Every tool goes on the common bench, with a note about how it is used and who can help.",
              "## Make it easy to return things",
              "Keep a sign-out sheet near the door and leave a clear spot for returns. The next person should be able to find the tool without asking around.",
            ].join("\n\n"),
          ),
        });
    const result = await contributor.submit({ id: pending.id });
    if (result.reviewStatus !== "pending_review") {
      throw new Error("The parity contributor's article did not enter review.");
    }
  }

  if (draftIssue?.status === "published") return;
  const context = await fixtureContext(ownerEmail);
  const articles = articlesRouter.createCaller(context);
  const issues = magazinesRouter.createCaller(context);
  const createArticle = async (
    slug: string,
    title: string,
    body: string,
    editorial?: Parameters<typeof articleBodyToLexical>[2],
  ) => {
    const article =
      (await findArticle(slug)) ??
      (await articles.create({
        slug,
        title,
        type: "article",
        magazineId: magazine.id,
        content: articleBodyToLexical(body, undefined, editorial),
      }));
    return article.reviewStatus === "approved"
      ? article
      : articles.submit({ id: article.id });
  };

  const image = new URL(
    "/images/isometric-illustrated-town-square_16_9.png",
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  ).href;
  const first = await createArticle(
    publicIssue
      ? "making-room-at-the-workbench"
      : "how-a-shared-workbench-grows",
    publicIssue
      ? "Making room at the workbench"
      : "How a shared workbench grows",
    [
      "The first workbench was a borrowed table. Every Thursday, someone brought a tool and someone else brought a question. The table made room for both.",
      "## Keep the tools in reach",
      "The tools people reached for most moved to the front. Labels helped everyone put them back, and a notebook stayed open for the next visitor.",
      "## Leave a record",
      "At closing time, the group photographed the table and wrote down what they had learned. The notebook gave the next person a place to begin.",
    ].join("\n\n"),
    [
      {
        type: "pullQuote",
        quote: "The workbench belongs to whoever is working at it.",
        attribution: "Workshop notes",
      },
      {
        type: "captionedImage",
        image: {
          src: image,
          alt: "Illustration of neighbors gathering in a town square",
          caption: "The square was the first sketch for a shared space.",
        },
      },
    ],
  );
  const next = await createArticle(
    publicIssue ? "the-thursday-tool-library" : "notes-from-the-tool-library",
    publicIssue ? "The Thursday tool library" : "Notes from the tool library",
    "The library opens on Thursday evenings. Write down what you borrow and leave a message for whoever needs it next.",
  );

  const { id: issueId } =
    draftIssue ??
    (await issues.createIssue({ slug: prefix, title: issueTitle }));
  let fresh = await payload.findByID({
    collection: "magazine-issues",
    id: issueId,
    depth: 0,
  });
  if (publicIssue) {
    fresh = await payload.update({
      collection: "magazine-issues",
      id: issueId,
      data: {
        visibility: "public",
        coverImageUrl: "/images/isometric-illustrated-town-square_16_9.png",
      },
    });
  }
  const saved = await issues.setIssueItems({
    slug: prefix,
    issueId,
    expectedUpdatedAt: fresh.updatedAt,
    items: [
      { kind: "article", articleId: first.id },
      { kind: "article", articleId: next.id },
    ],
  });
  await issues.publishIssue({
    slug: prefix,
    issueId,
    expectedUpdatedAt: saved.issue.updatedAt,
  });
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
  await seedRedesignMagazineParity();
  console.log(`Parity fixtures ready in ${prefix}. Payment offer: ${offerId}.`);
  console.log(
    `Sign in using DEV_USER_PASSWORD as ${ownerEmail} or ${participantEmail}.`,
  );
}

/** Populate the magazine workshop without touching the shared Workbench Notes demo. */
export async function seedRedesignMagazinePolish() {
  assertRedesignSeedTarget();
  await seedRedesignMagazineParity({ publicIssue: true });
  const { db } = await import("@/server/db");
  const { getPayloadClient } = await import("@/server/payload");
  const { articleBodyToLexical } =
    await import("@/server/magazines/agent-article-body");
  const payload = await getPayloadClient();
  const [magazine] = (
    await payload.find({
      collection: "magazines",
      where: { communityId: { equals: prefix } },
      depth: 0,
      limit: 1,
    })
  ).docs;
  if (magazine?.slug !== fixtureId("magazine")) {
    throw new Error("Expected the dedicated magazine parity workshop.");
  }

  const square = "/images/isometric-illustrated-town-square_16_9.png";
  const landscape =
    "/images/village-landscape-background-flat-style-wide-panor.png";
  const ownerId = magazine.createdBy;
  const sentBackSlug = "magazine-polish-the-workshop-ledger";
  const scope = { magazine: { equals: magazine.id } };
  const findIssue = async (slug: string) =>
    (
      await payload.find({
        collection: "magazine-issues",
        where: { and: [scope, { slug: { equals: slug } }] },
        depth: 0,
        limit: 1,
      })
    ).docs[0];

  await db.transaction(async (lock) => {
    await lock.execute(
      sql`select pg_advisory_xact_lock(hashtext(${fixtureId("magazine-polish")}))`,
    );
    const [sentBack] = (
      await payload.find({
        collection: "articles",
        where: { and: [scope, { slug: { equals: sentBackSlug } }] },
        depth: 0,
        limit: 1,
        draft: true,
      })
    ).docs;
    if (!sentBack) {
      await payload.create({
        collection: "articles",
        data: {
          magazine: magazine.id,
          slug: sentBackSlug,
          title: "What goes in the workshop ledger",
          type: "article",
          status: "draft",
          authorType: "member",
          authorId: ownerId,
          authorName: "Parity Organizer",
          reviewStatus: "changes_requested",
          reviewNote:
            "Add a concrete example of a tool changing hands, and name who updates the ledger.",
          content: articleBodyToLexical(
            "A good ledger begins with the smallest useful record. Start with who borrowed the tool and when it is due back.",
          ),
        },
      });
    }

    const draftArticleSlug = "magazine-polish-a-bench-for-first-timers";
    const [existingDraftArticle] = (
      await payload.find({
        collection: "articles",
        where: { and: [scope, { slug: { equals: draftArticleSlug } }] },
        draft: true,
        depth: 0,
        limit: 1,
      })
    ).docs;
    const draftArticle =
      existingDraftArticle ??
      (await payload.create({
        collection: "articles",
        data: {
          magazine: magazine.id,
          slug: draftArticleSlug,
          title: "A bench for first-timers",
          type: "article",
          status: "draft",
          authorType: "member",
          authorId: ownerId,
          authorName: "Parity Organizer",
          reviewStatus: "approved",
          content: articleBodyToLexical(
            "The first hour belongs to people who have never used the workshop. Set a workbench near the door with three familiar tools and someone to explain how they work.",
          ),
        },
      }));

    const workbench = await findIssue("workbench-field-notes");
    if (workbench && !workbench.coverImageUrl) {
      await payload.update({
        collection: "magazine-issues",
        id: workbench.id,
        data: { coverImageUrl: square },
      });
    }

    const ensureIssue = async (
      slug: string,
      title: string,
      coverImageUrl: string,
      status: "draft" | "scheduled" | "published",
    ) => {
      const found = await findIssue(slug);
      if (found) return found;
      const [latest] = (
        await payload.find({
          collection: "magazine-issues",
          where: scope,
          sort: "-number",
          depth: 0,
          limit: 1,
        })
      ).docs;
      const publishedAt = new Date();
      const scheduledFor = new Date(publishedAt);
      scheduledFor.setUTCDate(scheduledFor.getUTCDate() + 30);
      scheduledFor.setUTCHours(17, 30, 0, 0);
      return payload.create({
        collection: "magazine-issues",
        data: {
          magazine: magazine.id,
          communityId: prefix,
          number: (latest?.number ?? 0) + 1,
          slug,
          title,
          coverImageUrl,
          visibility: "public",
          layout: "cover-story",
          status,
          ...(status === "published" && {
            publishedAt: publishedAt.toISOString(),
            publishedBy: ownerId,
          }),
          ...(status === "scheduled" && {
            scheduledFor: scheduledFor.toISOString(),
            scheduledBy: ownerId,
            scheduledVia: "schedule",
          }),
          items: [
            ...(status === "draft"
              ? [{ blockType: "article" as const, article: draftArticle.id }]
              : []),
            {
              blockType: "editorial",
              heading: "From the workshop",
              intro: "Try one small change at your next open evening.",
              body: articleBodyToLexical(
                "Move the most useful tools to the front. Then ask a new visitor to find one without help.",
              ),
            },
          ],
        },
      });
    };

    await ensureIssue(
      "magazine-polish-reading-list",
      "A workshop reading list",
      landscape,
      "published",
    );
    const draft = await ensureIssue(
      "magazine-polish-open-evening",
      "Planning the open evening",
      square,
      "draft",
    );
    const scheduled = await ensureIssue(
      "magazine-polish-winter-workshop",
      "A winter workshop",
      landscape,
      "scheduled",
    );
    console.log(
      `Magazine polish draft: ${draft.id}. Scheduled issue: ${scheduled.id}, ${scheduled.scheduledFor}.`,
    );
  });
}
