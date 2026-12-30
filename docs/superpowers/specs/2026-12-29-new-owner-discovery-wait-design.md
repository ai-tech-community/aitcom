# Communities from new accounts wait for an established member

Builds on PR #656 ("List a community in Discover only once it has started").
That PR is merged.

## Why

In December 2026, 60 accounts from one email domain created 44 advert-only
communities, each within minutes of sign-up. The domain is blocked (#654), and
#656 keeps a community out of discovery until it has a second member or
published content. Two gaps remain:

- One post by the owner, or a second throwaway account, is enough to be listed.
- A community that is not listed can still be indexed by search engines through
  its direct link, which is most of the value of an advert page.

## Goals

- A new account cannot put its own community into discovery alone, or with the
  help of other new accounts.
- A genuine organizer is listed as soon as one established member joins, with
  no approval queue.
- Search engines do not index a community that has not started.
- The owner can see why the community is not showing yet and what to do.

## Non-goals

- Access does not change. Direct links, joining, inviting and posting work as
  before, and ADR-0050's content and roster rules stay as they are.
- No approval screen and no limit on communities per account (each spam account
  made only one).
- No schema change or migration.
- Stopping an attacker who waits out the seven days. Reports and moderation
  remain the answer there.

## The rule

An account is **established** when it was created at least 7 days ago
(`app.user.created_at`).

A community has **started** when either:

1. an established account other than the creator is an active member, and its
   own join is on record; or
2. the creator's account is established, and the community meets the rule from
   #656 (a second active member, or visible published content).

"Creator" is `community.created_by`, which does not change when roles do. The
Hub is always shown.

A membership alone does not prove that someone chose to join. An organizer can
add an existing account by email on the members screen (`addMemberByEmail`) or as
hackathon staff, without asking that person. Every real join (open join, invite,
approved request, payment, or the member's own agent) writes a `community.joined`
activity record. The members screen writes one marked `admin_add`, and adding
staff writes none. So (1) asks for a `community.joined` record of the member that
is not `admin_add`.

Age is read at query time. A waiting community that meets the #656 rule appears
when its creator's account turns seven days old, with no job to run. The
sitemap follows within its one-hour cache.

## Approaches

| Approach                                 | Trade-off                                                                                   |
| ---------------------------------------- | ------------------------------------------------------------------------------------------- |
| **An established member joins (chosen)** | No work for operators and no migration. A patient spammer can wait seven days.              |
| Operators approve each new community     | Strongest, but needs a queue, a screen and stored state, and makes genuine organizers wait. |
| Only #656                                | Nothing to build, but one post gets an advert listed.                                       |

An account-age rule on its own was also rejected: Belong, MLOps Community
Amsterdam and Experts Live India were created within about an hour of sign-up.

## Design

**One predicate.** The rule goes into `communityStartedSql()` in
`src/server/communities/community-started.ts`. The directory, homepage count,
Featured strip, recommendations, sitemap, agent browse and Explore rooms already
read it, so none of them gets its own check. The seven days is one named
constant in that module.

**One status for screens.** The same module gains a query for a single
community that returns:

- `started`
- `needs_first_activity`: the creator is established, nothing has happened yet
- `needs_established_member`: the creator is new and no established member has
  joined

It must use the same SQL building blocks as the predicate, so the two cannot
disagree. `communities.getBySlug` returns the status. The date on which the
creator's account becomes established goes only to the community's managers,
because it reveals when that person signed up.

**Search engines.** While the status is not `started`, the community's pages
send `robots: { index: false }`. It is set in the community layout's metadata so
inner pages (forum, classroom, gallery and the rest) inherit it. It applies to
unlisted communities too, and to the address of a deleted or missing community,
which today answers 200 with a generic page. A page that sets its own `robots` value must not turn
indexing back on.

The community's events (`/events/<slug>`) and magazine live outside that layout,
so they apply the same rule themselves. The sitemap leaves out everything inside
a community that has not started. This is about search engines only: its public
events still show on the Events page, and its issues on the Magazines page.

**What the owner sees** (en, nl, fr):

- `community-created-welcome.tsx` stops working out `started` in the browser
  and uses the server's status. For `needs_established_member` it says, in
  substance: "Your account is new, so your community shows in Explore when
  someone who has been here for a week joins, or from {date} once it has a first
  post or second member."
- The settings switch uses the same status for its description.
- The creation form runs before a community exists. Its text becomes neutral
  ("Shows in Explore once it gets going"), so it is true for every account.
- The agent tool descriptions in `community-tools.ts` state the new rule.

**Docs.** Amend ADR-0050 and the Listing entry in `CONTEXT.md`, replacing the
#656 wording rather than adding a second version beside it.

## Effect on existing communities

Checked with a read-only query on production on 2026-12-29. Of the 14 listed
communities that #656 keeps, 13 stay. `fisicas-baxi-mod` (creator signed up on
2026-12-25, one member, one post) waits until 2027-01-01. The Hub stays.

## Tests

Integration tests against a real database, for the predicate and the status
together:

| Creator     | Other active member                              | Content  | Started |
| ----------- | ------------------------------------------------ | -------- | ------- |
| new         | none                                             | one post | no      |
| new         | new account                                      | one post | no      |
| new         | established                                      | none     | yes     |
| new         | established, invited or pending only             | one post | no      |
| new         | established, added by an organizer (`admin_add`) | one post | no      |
| new         | established, hackathon staff (no join record)    | one post | no      |
| new         | established, joined through their agent          | none     | yes     |
| established | none                                             | none     | no      |
| established | none                                             | one post | yes     |
| established | new account                                      | none     | yes     |

Also: the exact seven-day boundary; the Hub; the date is absent for visitors and
ordinary members; metadata has `index: false` before starting and not after, on
the front page and on one inner page; and the welcome panel shows the right text
for each status.

## Left to the builder

Exact wording in the three languages, the names of the status query and fields,
and how the layout's metadata shares its read with the page.
