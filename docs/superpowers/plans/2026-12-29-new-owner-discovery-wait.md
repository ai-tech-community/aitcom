# New Owner Discovery Wait Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A community made by an account under 7 days old stays out of discovery and search engines until an established member joins, and its owner can see why.

**Architecture:** The rule extends `communityStartedSql()`, which every discovery surface already reads. A status expression built from the same SQL pieces feeds `communities.getBySlug` (owner copy) and the community layout's metadata (`noindex`). No schema change.

**Tech Stack:** Next.js App Router, tRPC, Drizzle SQL on Postgres, next-intl, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-29-new-owner-discovery-wait-design.md`

## Global Constraints

- Established = `app.user.created_at` at least 7 days ago. The number lives once, in `ESTABLISHED_ACCOUNT_DAYS`.
- Creator = `community.created_by`. The Hub (`HUB_SLUG`) always counts as started.
- Access, joining, inviting and posting do not change. No migration.
- The date the creator becomes established reaches managers only (active `owner`, `admin`, `moderator`).
- Copy ships in en, nl and fr together.
- `.env` points at production. Never run tests with it. DB tests use the command below.
- No AI credit lines in commits or the PR. Stage files by name. Never `git stash`.
- Check `memory_pressure` before a typecheck or full suite.

**DB test command** (called `DBTEST <file>` below). It needs the local containers `aitcom-postgres-1`, `aitcom-test-pg-forward` and `aitcom-test-wsproxy`; `docker start` them if stopped, and stop them again afterwards. Port 5432 may be an SSH tunnel to a remote database: use only 55432.

```bash
RUN_DB_TESTS=1 SKIP_ENV_VALIDATION=1 PAYLOAD_PUSH=false \
  NEON_LOCAL_PROXY=127.0.0.1:5433 \
  DATABASE_URL=postgres://postgres:postgres@127.0.0.1:55432/aitcom_test \
  pnpm exec vitest run <file>
```

CI skips DB tests, so a local run is the only proof of the SQL. A run that reports the tests as skipped is not a pass.

## Review Focus

1. Owner of a waiting community writes the first post: the welcome text must follow the server's status without a page reload (Task 3).
2. A database error while reading the status: a healthy community's page must still render and must not be marked `noindex` (Task 4).
3. The address of a deleted community: must be `noindex`, although the page answers 200 (Task 4).
4. A staff member whose role was revoked: must still not count as the established member (Task 1).
5. The creator leaves or hands over the owner role to another new account: the creator's age still decides (Task 1).

---

### Task 1: The rule

**Files:**
- Modify: `src/server/communities/community-started.ts`
- Create: `src/server/communities/community-started.integration.test.ts`
- Modify: `src/server/communities/directory.integration.test.ts`, `src/server/communities/live-rooms.integration.test.ts`, `src/server/api/routers/communities.integration.test.ts`, `src/server/api/routers/forum-visibility.integration.test.ts` (fixtures)
- Modify: `src/app/api/mcp/community-tools.ts:219,325`, `CONTEXT.md` (Listing), `docs/adr/0050-private-communities-follow-the-join-policy.md`

**Interfaces:**
- Produces, all from `community-started.ts`:
  - `ESTABLISHED_ACCOUNT_DAYS = 7`
  - `type CommunityDiscoveryStatus = "started" | "needs_first_activity" | "needs_established_member"`
  - `communityStartedSql(): SQL` (same name and callers as today)
  - `communityDiscoveryStatusSql(): SQL<CommunityDiscoveryStatus>`

- [ ] **Step 1: Write the failing DB test.** Copy the opt-in gate and cleanup pattern from `directory.integration.test.ts`. A helper inserts a creator, a listed community and its owner membership; `status(id)` selects `communityDiscoveryStatusSql()` and `started(id)` selects `communityStartedSql()`. Every case asserts both, and that `started === (status === "started")`.

```ts
const NEW = 0; // account age in days
const OLD = 30;
it.each([
  { creator: NEW, other: null, post: true, status: "needs_established_member" },
  { creator: NEW, other: { age: NEW }, post: true, status: "needs_established_member" },
  { creator: NEW, other: { age: OLD }, post: false, status: "started" },
  { creator: NEW, other: { age: OLD, membership: "invited" }, post: true, status: "needs_established_member" },
  { creator: NEW, other: { age: OLD, membership: "pending_approval" }, post: true, status: "needs_established_member" },
  { creator: NEW, other: { age: OLD, staff: "current" }, post: false, status: "needs_established_member" },
  { creator: NEW, other: { age: OLD, staff: "revoked" }, post: false, status: "needs_established_member" },
  { creator: OLD, other: null, post: false, status: "needs_first_activity" },
  { creator: OLD, other: null, post: true, status: "started" },
  { creator: OLD, other: { age: NEW }, post: false, status: "started" },
])("$status: creator $creator days, other $other, post $post", ...);

it("counts an account from exactly seven days", ...);
// creator created_at = now - 7 days - 1 minute, one post -> "started"
// creator created_at = now - 7 days + 1 minute, one post -> "needs_established_member"

it("goes by the creator, not the current owner role", ...);
// new creator demoted to member, another new account is owner, one post -> "needs_established_member"

it("ignores staff of another community's hackathon", ...);
// old member, staff on a challenge with a different communityId -> "started"

it("always counts the Hub as started", ...);
// the row with slug HUB_SLUG (create it if the test database has none) -> "started"
```

- [ ] **Step 2:** `DBTEST src/server/communities/community-started.integration.test.ts`. Expected: FAIL, `communityDiscoveryStatusSql` is not exported.

- [ ] **Step 3: Implement.** Keep today's body as a private `hasActivitySql()`. Add two private pieces; both were checked read-only against production columns:

```ts
/** The creator's account is at least ESTABLISHED_ACCOUNT_DAYS old. */
function creatorEstablishedSql(): SQL {
  return sql`exists (
    select 1 from "app"."user" u
    where u."id" = "app"."community"."created_by"
      and u."created_at" <= now() - make_interval(days => ${sql.raw(String(ESTABLISHED_ACCOUNT_DAYS))})
  )`;
}

/** An established account other than the creator joined by its own action. */
function establishedMemberJoinedSql(): SQL {
  return sql`exists (
    select 1 from "app"."community_membership" m
    join "app"."user" u on u."id" = m."user_id"
    where m."community_id" = ${COMMUNITY_ID} and m."status" = 'active'
      and m."user_id" <> "app"."community"."created_by"
      and u."created_at" <= now() - make_interval(days => ${sql.raw(String(ESTABLISHED_ACCOUNT_DAYS))})
      and not exists (
        select 1 from "app"."hackathon_staff" s
        join "public"."challenges" ch on ch."id" = s."challenge_id"
        where s."user_id" = m."user_id" and ch."community_id" = ${COMMUNITY_ID}
      )
  )`;
}
```

`communityStartedSql()` = `establishedMemberJoined or (creatorEstablished and hasActivity)`. `communityDiscoveryStatusSql()` = `case when slug = HUB_SLUG or communityStartedSql() then 'started' when creatorEstablished then 'needs_first_activity' else 'needs_established_member' end`. Inline the raw day count and the Hub slug as a literal so `content-visibility-queries.test.ts` keeps its parameter list. Update the doc comment: its "a first post is enough" sentence is now true only for established creators. Say why revoked staff still count as staff.

- [ ] **Step 4:** Run the same command. Expected: PASS, none skipped.

- [ ] **Step 5: Fix the older fixtures.** In the four listed DB test files, give creators that should be discoverable `createdAt` 30 days ago. In `directory.integration.test.ts`, add to "leaves out a listed community until something happens in it": with a creator made today and one post, `isListed()` and `counted()` stay false / 0; after a member made 30 days ago joins, they become true / 1. Do not weaken an assertion to make a file pass.

- [ ] **Step 6:** `DBTEST` the four files, then `SKIP_ENV_VALIDATION=1 pnpm exec vitest run src/server/communities`. Expected: PASS.

- [ ] **Step 7: Docs and tool text.** Both descriptions in `community-tools.ts` become: "Whether the community may appear in the public directory and in browse-communities. It shows there once it has a second member or something published in it, such as a first post. If its creator's account is less than 7 days old, it shows only once someone whose account is at least 7 days old joins." Rewrite the "started" sentences in `CONTEXT.md` and the ADR-0050 amendment in place, and add the reason (one post or a second throwaway account was enough). Then `grep -rn "second active member\|first post is enough" CONTEXT.md docs/adr src/server` and fix any stale statement of the old rule.

- [ ] **Step 8: Commit** the files above: `feat: keep new accounts' communities out of discovery until an established member joins`

### Task 2: The status in `getBySlug`

**Files:**
- Create: `src/server/communities/community-discovery.ts`
- Modify: `src/server/api/routers/communities.ts:319-370`
- Test: `src/server/api/routers/communities-get-by-slug.test.ts`, `src/server/communities/community-started.integration.test.ts`

**Interfaces:**
- Consumes: Task 1's `communityDiscoveryStatusSql`, `ESTABLISHED_ACCOUNT_DAYS`, `CommunityDiscoveryStatus`
- Produces:
  - `type CommunityDiscovery = { status: CommunityDiscoveryStatus; creatorEstablishedAt: Date }`
  - `readCommunityDiscovery(db: DB, slug: string): Promise<CommunityDiscovery | null>`; null for a missing or soft-deleted community
  - `getBySlug` output gains `discovery: { status: CommunityDiscoveryStatus; creatorEstablishedAt: Date | null }`

- [ ] **Step 1: Write the failing tests.** In the unit test, mock `@/server/communities/community-discovery` with a `fake.discovery` that returns `{ status: "needs_established_member", creatorEstablishedAt: new Date("2027-01-01T10:00:00Z") }`:

```ts
it.each(["owner", "admin", "moderator"])("tells a %s when the wait ends", ...);
// membership { role, status: "active" }
// -> discovery equals { status: "needs_established_member", creatorEstablishedAt: <that date> }

it.each([null, "outsider", "member"])("hides the date from %s", ...);
// -> discovery equals { status: "needs_established_member", creatorEstablishedAt: null }

it("hides the date from a manager who is no longer active", ...);
// membership { role: "admin", status: "banned" } -> creatorEstablishedAt null
```

In the DB test: `readCommunityDiscovery` returns the creator's `created_at` plus 7 days, and null for a soft-deleted slug.

- [ ] **Step 2:** `SKIP_ENV_VALIDATION=1 pnpm exec vitest run src/server/api/routers/communities-get-by-slug.test.ts`. Expected: FAIL, `discovery` is undefined.

- [ ] **Step 3: Implement** `readCommunityDiscovery` as one select from `communities` joined to `user` on `createdBy`, and add `discovery` to `getBySlug`. Take the viewer's role from the `communityStanding` call already there (`activeRole`). Keep `columns: { createdBy: false }`.

- [ ] **Step 4:** Run the unit test and `DBTEST src/server/communities/community-started.integration.test.ts`. Expected: PASS.

- [ ] **Step 5: Commit:** `feat: say why a community is not in discovery yet`

### Task 3: What the owner reads

**Files:**
- Modify: `src/components/communities/community-created-welcome.tsx`, `src/components/communities/manage/settings-form.tsx`, `src/app/[locale]/communities/[slug]/settings/general/page.tsx`
- Modify: `src/components/communities/feed/post-composer.tsx:195-201`, `src/components/communities/feed/use-video-post.ts:271`
- Modify: `messages/en.json`, `messages/nl.json`, `messages/fr.json`
- Test: `src/app/[locale]/communities/[slug]/_overview-client.test.tsx`, `src/components/communities/manage/settings-form.test.tsx`, the composer's existing test

**Interfaces:**
- Consumes: `community.discovery` from Task 2
- Produces: `SettingsForm` takes a new prop `discovery: RouterOutputs["communities"]["getBySlug"]["discovery"]`

- [ ] **Step 1: Write the failing tests.** Replace the `it.each` table "says whether Explore shows the community yet" so it is driven by `discovery.status`:

| joinPolicy | status | text key |
| --- | --- | --- |
| open | needs_first_activity | `publicAccess` |
| open | started | `publicStartedAccess` |
| open | needs_established_member | `publicNewOwnerAccess` |
| invite_only | needs_first_activity | `listedAccess` |
| invite_only | started | `listedStartedAccess` |
| invite_only | needs_established_member | `listedNewOwnerAccess` |

Add one row where `posts: [{ id: 1 }]` and the status is `needs_established_member`: it must show `publicNewOwnerAccess`, not the started text. In the settings test, with real English messages, assert the switch description for each status, and "1 January 2027" formatted for the locale. In the composer test, assert that a successful post calls `communities.getBySlug.invalidate({ slug })`.

- [ ] **Step 2:** `SKIP_ENV_VALIDATION=1 pnpm exec vitest run` on those test files. Expected: FAIL.

- [ ] **Step 3: Implement.** The welcome panel drops its local `started`; `hasPost` and `hasMembers` stay for the progress steps. Format the date with `useFormatter().dateTime(date, { dateStyle: "long" })`. When `creatorEstablishedAt` is null, use the `needs_first_activity` text, which needs no date. Both post mutations also invalidate `communities.getBySlug` for the slug.

Copy. `{joining}` works as it does today:

| Key | en | nl | fr |
| --- | --- | --- | --- |
| `redesign.creation.publicSummary` | Public. Shows in Explore once it gets going. {joining}. | Openbaar. Te vinden in Ontdekken zodra er iets gebeurt. {joining}. | Publique. Visible dans Découvrir dès qu’elle prend vie. {joining}. |
| `redesign.creation.listedSummary` | Shows in Explore once it gets going. {joining}. | Zichtbaar in Ontdekken zodra er iets gebeurt. {joining}. | Visible dans Découvrir dès qu’elle prend vie. {joining}. |
| `redesign.creation.welcome.publicNewOwnerAccess` | Public. Anyone can join. Your account is new, so it shows in Explore when someone who has been here for a week joins, or from {date} once it has a first post or second member. | Openbaar. Iedereen kan lid worden. Je account is nieuw. Daarom is je community te vinden in Ontdekken zodra iemand die hier al een week is lid wordt, of vanaf {date} na een eerste bericht of tweede lid. | Publique. Tout le monde peut la rejoindre. Votre compte est récent : elle sera visible dans Découvrir quand une personne inscrite depuis une semaine la rejoindra, ou à partir du {date} après une première publication ou un deuxième membre. |
| `redesign.creation.welcome.listedNewOwnerAccess` | Your account is new, so it shows in Explore when someone who has been here for a week joins, or from {date} once it has a first post or second member. Only members can see inside. {joining}. | Je account is nieuw. Daarom is je community zichtbaar in Ontdekken zodra iemand die hier al een week is lid wordt, of vanaf {date} na een eerste bericht of tweede lid. Alleen leden kunnen binnenkijken. {joining}. | Votre compte est récent : elle sera visible dans Découvrir quand une personne inscrite depuis une semaine la rejoindra, ou à partir du {date} après une première publication ou un deuxième membre. Le contenu est réservé aux membres. {joining}. |
| `communities.manage.listedInDirectoryStarted` | Show this community in Discover | Deze community tonen in Ontdekken | Afficher cette communauté dans Découvrir |
| `communities.manage.listedInDirectoryNewOwner` | Show this community in Discover, once someone who has been here for a week joins, or from {date} once it has a first post or a second member | Deze community tonen in Ontdekken, zodra iemand die hier al een week is lid wordt, of vanaf {date} na een eerste bericht of tweede lid | Afficher cette communauté dans Découvrir, dès qu’une personne inscrite depuis une semaine la rejoint, ou à partir du {date} après une première publication ou un deuxième membre |

`communities.manage.listedInDirectoryDescription` stays as the `needs_first_activity` text. The settings text says "the creator" nowhere, because another manager may read it.

- [ ] **Step 4:** Run the same tests plus `src/components/communities/create-community-dialog.test.tsx` and any test that checks message keys match across languages. Expected: PASS.

- [ ] **Step 5: Commit:** `feat: tell new owners when their community shows in Explore`

### Task 4: Search engines

**Files:**
- Modify: `src/app/[locale]/communities/[slug]/layout.tsx`
- Test: `src/app/[locale]/communities/[slug]/layout.test.tsx`

**Interfaces:**
- Consumes: `readCommunityDiscovery(db, slug)` from Task 2
- Produces: `generateMetadata({ params }): Promise<Metadata>` in the layout

- [ ] **Step 1: Write the failing tests** with `readCommunityDiscovery` mocked:

```ts
it.each(["needs_first_activity", "needs_established_member"])("keeps a community out of search while it is %s", ...);
// expect(metadata).toEqual({ robots: { index: false } })
it("lets search engines index a community that has started", ...);   // toEqual({})
it("keeps the address of a missing or deleted community out of search", ...); // null -> { robots: { index: false } }
it("does not hide a community when the status cannot be read", ...); // rejects -> toEqual({})
```

- [ ] **Step 2:** `SKIP_ENV_VALIDATION=1 pnpm exec vitest run 'src/app/[locale]/communities/[slug]/layout.test.tsx'`. Expected: FAIL.

- [ ] **Step 3: Implement.** Return only `robots`, so titles and descriptions of the pages are untouched. Log the caught error with the logger used elsewhere on the server. Today no page under `communities/[slug]` sets `robots: { index: true }`; confirm with grep, since a page's own value replaces the layout's.

- [ ] **Step 4:** Run the test again. Expected: PASS.

- [ ] **Step 5: See it in the real output.** Run the app against the local test database (not `.env`), with one waiting and one started community. `curl -s` the front page and the forum page of each and look for `<meta name="robots"`. Expected: `noindex` on both pages of the waiting community, absent on both pages of the started one. Stop the server afterwards.

- [ ] **Step 6: Commit:** `feat: keep communities that have not started out of search engines`

### Task 5: Whole-branch checks and pull request

- [ ] **Step 1:** Search `origin/main` and open PRs for `communityStartedSql` and "discovery"; rebase if main moved.
- [ ] **Step 2:** Check `memory_pressure`, then run `pnpm typecheck`, `pnpm lint` and the full suite (`SKIP_ENV_VALIDATION=1 DATABASE_URL=postgres://x:x@127.0.0.1:1/x pnpm test`), no more than two at once. Expected: no failures.
- [ ] **Step 3:** `DBTEST` the new DB test file and the four fixture files once more on the final commit. Expected: PASS, none skipped.
- [ ] **Step 4:** `git status --short` shows none of this branch's files. Push and update PR #657 (or open the build PR if #657 is merged): the pattern used, what was rejected and why, the DB test output (CI does not run those), and the effect on production: `fisicas-baxi-mod` waits until 2027-01-01.
- [ ] **Step 5:** A fresh reviewer gets only the PR number.
- [ ] **Step 6: After Greg merges,** check the live site: the directory still lists the other 13 communities, and a deleted spam address now returns `noindex`.
