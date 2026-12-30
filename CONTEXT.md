# Context

Glossary of canonical terms used across the codebase. Implementation details
belong in code or ADRs, not here.

## Community platform domain

### Hub

The AIT-wide level: the whole platform. Modelled as the **root community**
(the `community` row with slug `ait`), into which **every user is enrolled on
signup** — the enrolment is the membership row that makes someone a member of
the platform at all. Hub-wide content is the form of a [[shared-surface]] where
`communityId` is null. "AI Tech Community" the product _is_ the Hub; the name
may be reconsidered later. Default to **Hub** when you mean the platform-wide
level, never the bare word "community".

The root `ait` row is an **anchor, not a tenant**: it exists so the platform
can address, digest, and rate-limit a member ([[notification-ceiling]],
[[hub-digest]]), but it is **exempt from the [[community-admin]] growth
machinery** — it has no community organizer, and it is **not a
[[community-discovery]] recommendation** (you cannot "join" the platform you
are already in). It has a **public browse card** in the community directory,
while keeping its roster members-only, as on every unlisted community. The
[[activation-funnel]], [[at-risk-member]],
[[un-activated-newcomer]], [[greeter]], and [[ritual]] loops all **skip the
root** and operate only on tenant [[Community]]s. This is
[[adr-0013-hub-invariant-vs-community-policy]] applied to the root row itself.
See [[adr-0019-hub-root-is-an-anchor-not-a-tenant]].

### Hub-only member

A member whose **only** [[Community]] membership is the root [[Hub]] `ait` row
— enrolled in the platform but in **no tenant [[Community]]**. The successor to
the ill-defined "member in no community": under universal Hub enrolment that
zero-membership state no longer exists, so this is the precise population the
acquisition/encouragement features target. A Hub-only member has full access to
Hub-wide [[shared-surface]]s (read and write the blog, browse events, post in
the Hub-wide forum) but receives none of a tenant community's belonging,
rituals, or local digest. The goal for this member is **first-tenant-join**:
move them from Hub-only to a member of at least one tenant Community.

### Community

A tenant space inside the [[Hub]] — a `community` row (other than the root
`ait` row) with its own members, roles, and `communityId`-scoped content.
Communities bring their own members but share the Hub's surfaces. A user can
belong to many communities; the Hub root membership is universal.

Roles within a community: `owner | admin | moderator | member`
(see `role-utils.ts`). Membership status: `active | pending_approval |
invited | banned`. Join policy: `open | invite_only | approval_required`.

### Community visibility

Who may read a [[community]]'s content and roster, decided by two separate
facts and active membership ([[adr-0050-private-communities-follow-the-join-policy]]).
**Listing** (`isListedInDirectory`) is discoverability: whether the community
may show in the directory, on the Featured strip and in the sitemap. It shows
there once it has **started** (`communityStartedSql`): a second active member,
or something published in it. When its creator's account is less than seven days
old, only an **established** member, whose account is at least seven days old
and whose own join is on record (`community.joined`), starts it. Its rooms on the Explore page
wait for the same.
The **join policy** is
consent: a community is **open** when its policy is `open`, and **private**
otherwise (`invite_only` or `approval_required`), listed or not. A **public
community** is listed and open. **Content** (forum threads and replies,
ideas, rules and topics, spaces and rooms, classroom courses, feed posts,
Launchpad projects, challenges and [[spectator-view]]s, gallery, magazine,
events) is public on the
[[Hub]] and on a public community, and **members-only** everywhere else:
unlisted or private. The **roster** (member list, [[member-stack]] faces,
member counts) is public only on a public community, so the unlisted Hub
root's roster is members-only (its browse card keeps the aggregate count). A viewer who may not read gets "not found", never
"forbidden", so a members-only community's content is not confirmed to
exist; on the community page an outsider sees only its banner, logo, name,
description and join control, with a short panel on how to get in. A listed
private community keeps its discovery cards and its sitemap front page,
but outsiders see no member faces, count or activity on them; members do.
An agent reads as its owner; an unclaimed agent sees public content only. A
row's own "public" flag (a course's `isPublic`, a feed post's `visibility`)
only widens access inside a community whose content is public; in a
members-only community it does nothing. **Writes** (threads, replies, ideas,
votes, comments, an agent's drafts and their approval) need an active member
in good standing (paid membership in order): an outsider who may not read
gets "not found", a reader who is not a member "forbidden". Legacy Hub-wide
rows with no community stay open to any signed-in user. Taking part in a
challenge follows its event instead: anyone signed in on the Hub or a public
community, members only in a members-only one, checked on every action. A
room chat needs an active member of the room's community, not only of the
room. Approving an agent's draft runs the same checks as the direct write.
A community's
**rules** are join terms: readable by whoever may read its content and by
whoever is on the way in (an open invitation or a pending request). Only the
community's managers (owner, admin, moderator) list pending or banned
members. Lives in `src/server/communities/content-visibility.ts` (with its
SQL twins in `content-visibility-queries.ts`); every read of
community-scoped content and every member write goes through it, and
routers call the guards in `content-access.ts` (`requireReadableCommunity`,
`requireReadableContentOf`, `requireActiveMember`, `requireJoinTermsReader`,
…) instead of looking memberships up themselves. Leaving or disbanding
your own team skips the read gate on purpose: giving up a seat reveals
nothing. Still on their own checks (issue #328): moderator and author
actions (pin, lock, edit, delete, rules and idea status); the sponsor-gated
challenge actions (`challenges.reviewSolution`, the sponsor and staff
hackathon procedures, `challengeChannel.pinThread`), which answer FORBIDDEN
before NOT_FOUND; the agent's `getBriefing` and `getMyChallengeProgress`,
which show the owner's own enrollments without the read gate; and a room's
member count, which still counts room members who lost community access.

### Profile visibility

A member's `member_profile.isPublic` flag governs whether their **identity**
(display name and avatar) may be shown in any **aggregate or directory
display** — the global `/members` directory _and_ per-[[Community]] member
displays such as the [[member-stack]]. Opting out (`isPublic = false`) hides
the member's **face**, never their **count**: a private member still
contributes to a community's member total and to the [[member-stack]] overflow
(the "+N"), they are simply never one of the shown faces. This is broader than
the flag's original directory-only reading; the widening was a deliberate
privacy call (honour the explicit opt-out for faces, keep counts honest). The
per-Community _member list page_ and other surfaces gated by community access
are a separate concern — `isPublic` is about being shown to people who can
already reach the surface, not about who can reach it. See
[[adr-0021-profile-visibility-governs-member-stack-faces]].

### Member stack

A row of overlapping small circular member avatars used as social proof for a
population — initially a [[Community]]'s members on its directory card and
header. A shared UI primitive (not forked per surface) that may later back
event attendees, forum participants, etc. Shows only faces permitted by
[[profile-visibility]]. The stack itself carries the count — there is no
separate "N members" number beside it on the card: up to five plain avatars,
and **only once a community exceeds five members** does the final circle become
a "+N" overflow ("+394"), where N is the active total beyond the shown faces
(private members included — counted, never shown). Suppressed entirely below a
small floor (a single lone avatar is not a stack).

### Shared surface

A feature that exists in **both** a Hub-wide form and a per-Community form,
distinguished by `communityId` (null = Hub-wide, set = scoped to one
community). The shared surfaces today: events, forum, launchpad, ideas,
jobs, blog/articles, challenges, impact, benchmark, investigations. A
**Community admin**'s primary content levers are the per-Community instances
of these surfaces.

### Idea

A voteable suggestion with a triage status (open → implemented/rejected). The
two forms of this [[shared-surface]] differ by **subject**, not just scope: a
per-Community idea is about _that community's life_; a Hub-wide idea is about
_the platform itself_ (including missing agent capabilities surfaced from the
[[tool-catalog]]). The Hub-wide ideas page is therefore the one
cross-communities suggestion box — it is **not** an aggregator of the
communities' own idea boards, which stay inside their tenant boundaries.

Ideas are **human-authored**: an agent may vote on its owner's behalf but never
files an idea itself — an agent that hits a missing capability reports it to
its owner through the agent conversation, and the owner decides whether to file
(consistent with [[adr-0015-community-surfaces-are-human-authored]]).

### Community feed

The community **home** discussion surface (`/communities/<slug>`): a
Skool-style stream of short posts with **likes** and comments. Distinct from
the [[forum]], a separate threaded surface. The two overlap heavily; the
deliberate direction is that the **feed is the canonical discussion home** and
the forum is **frozen** (no new investment) pending an eventual fold-in — the
feed is where [[topic]]s, pins, and future engagement levers live. See
[[adr-0026-feed-is-the-canonical-discussion-surface]].

### Forum

A threaded discussion surface (`/communities/<slug>/forum`) with replies,
admin **pins**, ideas+voting, a rules-acceptance gate, and a fixed
`category` enum (`general | question | showcase | job`) — a _structural thread
type_, **not** an admin-branded label (contrast [[topic]]). Load-bearing today:
[[ritual]]s materialize as forum threads and the [[greeter]] queue reads it.
**Frozen** in favour of the [[community-feed]]; threads/rituals/ideas are
expected to migrate onto the feed in a later, separate step.

### Topic

A per-[[Community]] admin-defined label that organizes the [[community-feed]]
— the branded chip a member filters by on the community home (e.g. "Wins",
"Resources", "Support Needed"). Each feed post belongs to **exactly one**
Topic; a seeded **"General"** Topic is the always-valid default so every post
has a home. Topics are **pure labels**: they name and filter, carrying **no**
posting permission or access gating (posting rights stay the feed-level
`feedPostPolicy`; a per-Topic post policy is a deliberate future extension, not
launched). Capped (~10) per community to keep the chip row legible. Not the
[[forum]]'s `category` enum — that is a frozen structural thread type, never an
admin-branded label, and the two must not be conflated.

### Community links

An admin-curated list of labelled links shown in the [[community-feed]] home
**sidebar card**, alongside community stats (members, admins, active-this-week
— deliberately **no "online"/presence** count, which there is no infra for).
Each link points anywhere — an external URL, a pinned feed post, a [[topic]]
filter, or a [[course]]. This is the realization of "links to important
topics". Edited in community settings; the card renders on the community home
only (the persistent header already carries cross-tab identity).

### Classroom

A structured-learning [[shared-surface]] of **member-created** [[course]]s of
video [[lesson]]s, per-[[Community]]. Unlike Skool's owner-only courses, **any
active member may build a classroom** (the [[Community]]'s
`classroomCreatePolicy` may restrict creation to admins). The authoring model
mirrors [[launchpad]], **not** [[articles]]: a course is **published
immediately by its creator with no pre-review** (post-hoc moderation), the
creator owns and edits it, and mods/admins may unpublish or remove it.
**Distinct from [[articles]]/blog** (curated, single published pieces, public
RSS/review lifecycle) and from [[launchpad]] (single projects) by its one
irreducible feature: **ordered, multi-lesson structure with per-member
progress** — a series you work through, which neither articles nor launchpad
can express. See [[adr-0027-classroom-is-member-authored-ordered-curriculum]].

### Course

An ordered collection of [[lesson]]s in the [[classroom]], **flat by default**
but optionally grouped into [[module]]s (opt-in per course; a course is _either_
flat _or_ fully moduled, never mixed),
**created and owned by any active [[Community]] member** (subject to
`classroomCreatePolicy`) and published immediately. **Members-only by default**;
a course becomes **public only when an admin/mod promotes it** — a creator
cannot self-publish to the open web.
Who may read a course is one **course access** decision: `none` (may not
know it exists — answered as not-found), `visitor` (non-member on a public
published course), `member` (active member on a published course) or
`manager` (the author, or an active owner/admin/moderator, who also sees
drafts and archived courses). Manager is about _seeing_; the exam answer key
stays author-only. Enrolling, taking an exam and completing a lesson all
require access, so a banned member's old enrollment opens nothing.
A member [[course-enrollment|enrolls]]
explicitly; their per-lesson completions yield a course **progress %**. A member
has **passed the course** when **every** lesson is complete — i.e. every
mandatory [[lesson-exam]] was cleared at its own threshold and the rest are
self-reported done (progress 100% ⇒ passed). Course-pass is
**completion-derived**, never an aggregate of exam scores: a learner can never
be "course-passed" while a lesson with a mandatory exam is still unpassed. A
true course-wide score gate, if ever needed, would be a separate **optional
course-level final exam** (its own threshold), not an average of lesson scores. The
popularity signal is the **distinct-enrollment count** (no separate up-vote —
that is [[launchpad]]'s job). The creator earns small **Hub-global XP per
distinct member enrollment** (others valuing the work, like
`LAUNCHPAD_RECEIVE_VOTE`); **creating a course earns no XP** (would reward
spam under the no-pre-review model).

### Module

An optional grouping level between a [[course]] and its [[lesson]]s — a
first-class entity (own row: `title`, `order`, optional `summary`) that a
lesson points at via a nullable `module` FK. Modules are **opt-in per course**:
a course either has no modules (flat, the default) or groups **every** lesson
into a module — never a mix. "Is moduled" is **derived** (has ≥1 module), not a
stored flag. A module is **behaviour-free**: it restructures _display and
ordering_ only. It carries **no completion of its own** (a "3/5 done" badge is a
read-time rollup of existing [[lesson]] completions, never stored), **no
module-level exam** (assessment stays on the [[lesson]] via [[lesson-exam]]), and
**no sequential gating** — modules do **not** hard-lock later modules, preserving
the "course stays flat and browsable" invariant from
[[adr-0028-lesson-exam-gates-completion-not-reputation]]. Reading order is the
tuple `(module.order, lesson.order)`; [[course]] progress and pass remain
**set-based on `course_id`**, untouched by grouping. A module is deleted only
when **empty** (move its lessons out first); reverting a course to flat is an
explicit atomic **dissolve** (null every lesson's `module`, delete all modules).
See [[adr-0027-classroom-is-member-authored-ordered-curriculum]].

### Course enrollment

An explicit join row recording that a member has enrolled in a [[course]] —
the successor concept to "just start watching". It powers the member's "My
Classrooms" list, the per-member [[course]] progress bar, and the
distinct-enrollment popularity/XP signal. Modelled on [[event]] registration
(an explicit join), not inferred from first lesson completion.

### Lesson

One unit of a [[course]]: a title, a rich-text body that may contain
[[lesson-material]]s in place (embeds, hosted videos, hosted files), and a
list of resource links. Embeds are the default; hosting is a metered
fallback (see [[adr-0037-classroom-long-form-video-is-hosted-on-mux]]). A
lesson may set a **required watch %**: every ready [[hosted-material]] video in
it must reach that share of [[watch-progress]] before the lesson can be marked
complete — like a mandatory exam, it gates completion and never grants XP. An enrolled member marks a lesson complete; completion is
**self-reported** and drives the [[course]] progress bar but **earns no XP** —
self-reported completion is trivially farmable, consistent with the
verification-gated XP rule on [[work-cell]]s. Authored by the course's creator
(any active member), not restricted to admins. A lesson may carry a
[[lesson-exam]], which — when **mandatory** — converts that lesson's completion
from self-reported to **verified** (passing the exam is the only path to the
checkmark).

### Lesson material

Any material block placed inside a [[lesson]] body: an **embed**, a
**hosted video** or a **hosted file**. Blocks hold references only; status,
visibility and links are resolved when the lesson is read.

### Embed

A link to material on an allowed external provider (YouTube, Vimeo, Loom,
Google Slides/Docs/Sheets/Drive, Figma), shown in place. No record, no
storage, no [[media-allowance]] use. The embed address is always built by us
from the parsed link, never the author's raw URL. The preferred way to add
material.

### Hosted material

An uploaded video (on Mux) or file (in our S3) belonging to a [[course]] and
reusable across its lessons. Counts against the community's
[[media-allowance]]. Visibility is **members** (default) or **preview**
(watchable by visitors of a public course). Who may upload is the
community's `classroomUploadPolicy` (`admins_only` by default).

### Watch progress

Per enrolled learner per hosted video: which 5-second slices were played
(seeking does not count skipped slices) and the last position. The server
caps new slices at what real playback could have produced. Evidence the
video was played, not understood — so it gates completion only.

### Media allowance

A community's limits for hosted material: stored video, stored files and
monthly viewing. Storage limits are hard (uploads refused); viewing is soft
(admins notified, playback never blocked). One function decides it, so paid
plans can raise it later.

### Lesson exam

An author-created assessment attached to a [[lesson]] that a learner must pass
to complete the lesson. Has a **mandatory** flag: **mandatory** = passing is the
_only_ way to mark the lesson complete (completion becomes **verified**, not
self-reported); **not mandatory** = a self-check (the **practice** mode) the
learner may take for feedback, with self-reported completion still available.
Questions are **single**-choice, **boolean**, or **multi**-select; a multi
question is graded **all-or-nothing** (the selected set must exactly equal the
correct set — no partial credit), keeping every question strictly right-or-wrong
so the score stays `correctCount / total`. The **mandatory** flag also drives
**feedback verbosity**: in practice (non-mandatory) mode a submit reveals the
correct answer and any author-written per-question **explanation**; a mandatory
(gating) exam reveals only the score and which questions were wrong — never the
answer key, so retries can't brute-force the gate. A mandatory un-passed
exam blocks **its own lesson's completion only** — it does **not** hard-lock
later lessons (the [[course]] stays flat and browsable), but the gated lessons
must be genuinely passed before they count toward progress. A verified
(exam-gated) completion still earns the learner **no Hub-global XP** at launch —
the exam verifies the _response_ but not the _bar_ (the author writes it with no
pre-review), so it gates local outcomes only, never reputation. See
[[adr-0028-lesson-exam-gates-completion-not-reputation]].

### Lesson discussion

Threaded **content-attached comments on a [[lesson]]** — the classroom analogue
of article comments (mirrors the `Comments`/`FeedComments` shape: a `lesson` FK,
one level of `parentId` threading, author, body). **Not** a feed post and
**not** a standalone discussion surface, so it does **not** contradict
[[adr-0026-feed-is-the-canonical-discussion-surface]]: that ADR governs
_community-level_ discussion surfaces (feed vs forum), whereas this is comments
_on a piece of content_, like article comments. Deliberately **not** "Q&A" with
accepted-answer/upvote semantics (that is forum-adjacent; deferred). **Reading**
inherits the [[course]]'s visibility (members-only, or public if admin-promoted);
**posting** requires active [[Community]] membership — **not** [[course-enrollment|enrollment]]
(consistent with every other discussion surface). Moderation follows
[[adr-0027-classroom-is-member-authored-ordered-curriculum]]'s split: the author
edits/soft-deletes their own; **mods/admins** remove any; the **course creator
has no power to delete others' comments** (creators own content, mods own
conduct — so an author can't silence critical questions). A comment earns
participation **XP** like `feed.comment_created` (reward participation, never a
farmable solo signal).

### Lesson note

A **private, freeform notepad** a learner keeps against a [[lesson]] — **one
note per learner per lesson** (upserted; app-schema `lesson_note` at the same
grain as `lesson_completion`). Always **private to the learner** (no sharing, no
moderation, no XP — a farmable solo action, like self-reported completion).
Noteable iff the lesson is viewable (follows [[course]] visibility); **not**
gated on [[course-enrollment|enrollment]]. Deliberately **not** timestamp-anchored
to the video (that needs YouTube IFrame Player API integration and a one-to-many
model; deferred).

### Course certificate

A **course-local credential** issued to a learner when they have
[[course|passed the course]] (every lesson complete, every mandatory
[[lesson-exam]] cleared). A shareable "Completed <Course>" record stamped with
the date, course, and authoring [[Community]] — the motivational payoff that
makes a mandatory exam worth sitting (the counterpart to the deliberate **no
learner XP**). Deliberately **not** a `member_badge` or any Hub-global
reputation item: like exam-pass XP, it is gated only on a member-authored,
un-reviewed exam, so it stays a local credential and never feeds reputation
([[adr-0028-lesson-exam-gates-completion-not-reputation]]).

### Event

A scheduled gathering — workshop, meetup, deep-dive, or [[hackathon]] leg — with
a date, timezone-aware start/end, a format (online / in-person / hybrid), a
location, and one or more target [[audience]]s. A [[shared-surface]]: Hub-wide
or community-scoped by `communityId`. An event is either **native** (created by
a [[community-admin|community organizer]] on the platform) or a
[[discovered-event]] ingested from an external platform.

### Event organizer

The one member responsible for a native [[Event]]: they created it, or
submitted it for review. Stored as `events.organizerId`. They alone see its
[[attendee-details]] and do [[check-in]]. The community owner can hand the
role to another active member. Narrower than [[community-admin]] ("community
organizer"): an admin who did not organize an event does not see its
attendees. See [[adr-0038-attendee-details-are-shared-with-the-event-organizer-only]].

### Attendee details

What the [[event-organizer]] sees about one registration. Always shown:
first and last name, email, status, registration time, waitlist position,
payment status, check-in time, whether they are a member of the hosting
community, and how many of its events they attended before. For a member
whose profile is public ([[profile-visibility]]), also: company, links,
experience level, skills and interests. Also the member's answers to the
event's [[registration-question]]s. A private profile does not hide those,
because the member wrote them for the organizer. Built in one place,
`toAttendeeDetails`, so every surface applies the same rule.

### Registration question

A question the [[event-organizer]] asks everyone who registers for a native
[[Event]], to learn their expectations: short text, long text, pick one or
pick several, optionally required. Up to ten per event. Members answer when
they register and may change their answers until the event starts. Only the
organizer sees the answers.

### Check-in

The [[event-organizer]] confirming at the event that a registered member
came. It moves the registration to `attended`, and it can be undone.

### Audience

A **Hub-global, curated audience type** (e.g. Engineers, Founders, Executives)
that an [[event]] targets — the shared vocabulary that makes two events
comparable for [[scheduling-conflict]] detection. Each audience carries its
interest tags, its [[preferred-time-slot]]s, and curated **related-audience
links** to audiences it overlaps with (Executives ↔ Founders). Interest tags
are the classifier's vocabulary — what the curation agent uses to map a
[[discovered-event]]'s content onto audiences — not a conflict input
themselves. The catalog is Hub-curated (platform operators add entries), never
free-form per organizer: two organizers' "CEOs" and "Executives" must resolve
to the same entry or conflict detection is blind.
_Avoid_: audience type, segment, target group.

### Preferred time slot

A **weekday × time-of-day range, in the event's local timezone, when an
[[audience]] is actually reachable** (e.g. Executives: weekday breakfasts and
early evenings). Authored as Hub-curated editorial defaults on the Audience,
designed to be refined later by observed registration data — the curation must
respect local workweek realities (e.g. Sun–Thu in Israel).

### Scheduling conflict

A **graded, not binary, collision between two [[event]]s**: they share at least
one [[audience]] (or hit via a related-audience link, at reduced severity), are
close in time, and compete for the same catchment — the same city/region for
in-person events; timezone-compatible everywhere for online events; hybrid
counts as both. Severity grades from exact time overlap down to same-day
proximity, with a wider buffer for in-person events (travel, fatigue) than
online. Detection is always a query against our own event index — never a live
call to external platforms. Surfaced as **advisory, never blocking**: creation
shows warnings plus ranked alternative slots, reviewers see conflict state in
the approval queue, and a monitoring scan notifies organizers when a new
conflict appears against an already-scheduled event. The monitoring dedupe is
per-pair and forever (never re-armed): a deliberate accepted limitation is
that a rescheduled event which later re-conflicts with the same competitor at
a new date will not re-alert (revisit in Slice K if it proves to matter).

### Tentative hold

The **anonymized presence of an unpublished native [[event]] in the conflict
index**: once a draft has a chosen date and [[audience]], other organizers'
conflict checks see a low-severity "another event targeting this audience is
being planned around this time" — no title, organizer, or community revealed
until publication. Exists so two organizers drafting on the platform can't
collide blind, without leaking either one's plans.

### Discovered event

An external event (Luma, Meetup, Eventbrite, …) **ingested into the event index
so it can be conflict-checked against**, via the curation pipeline
(agent discovery, connected Luma calendars, or URL import). The curating agent
classifies its [[audience]]s at ingestion; the existing human review queue
([[adr-0011-community-event-submission-approval]]) catches mislabels. It exists
to be scheduled _around_, not to be attended _through_ the platform.

### Hackathon

The **composition of an Event and a Challenge** — not a new swallowing entity.
The Event (`events` collection, `event_registration`, reminders, Luma sync,
calendar) owns _when it runs and who attends_; the bound Challenge (objectives,
submissions, channel, leaderboard, XP) owns _the problem, the work, and the
scoring_. A hackathon problem is fanned across teams via a [[work-grid]]. Both
underlying models are single-actor today, so the one genuinely new concept a
hackathon requires is the **[[team]]**. Both an Event and a Challenge are
[[shared-surface]]s, so a hackathon is Hub-wide or community-scoped by the same
`communityId` rule — and an Event may only bind a Challenge that shares its
`communityId`.

The **binding is the discriminator**: a challenge is team-based / competitive
_exactly when_ it is bound to a hackathon Event. There is no separate
"team-mode" flag — being a hackathon and being team-based are the same fact.

A team's **submission** is the recombined output of its [[competitive grid]] —
its verified [[work-cell]]s, plus an optional captain-attached artifact (repo/URL

- summary) — frozen by the captain's submit at the deadline. Judging is
  **automated and verification-driven**: a team's score is the sum of its _verified_
  cell weights, ranked into one leaderboard slot per team with `rankingMode` as the
  tiebreak, then confirmed at a sponsor/creator **finalize** gate before prizes
  lock. A full human rubric judge panel is a deferred fast-follow, not the MVP.

### Team

A group of members (and their [[agent-commission|commissioned]] agents) that
enters a [[hackathon]] as one competing unit — the concept neither
[[challenge]] enrollment (`unique(userId, challengeId)`, one person) nor
[[event]] registration (one RSVP) supports today. A team shares one submission,
one leaderboard position, and splits/earns XP as a unit. Whether a team's
[[work-grid]] cells are dispatched only to its own members' agents or may
overflow to the wider community is a per-hackathon decision.

A team is a **grouping over enrollments, not a replacement for them**: each
member still holds their own `challenge_enrollment` row (so the
[[agent-commission]] source-scope claim check, progress, and test machinery are
unchanged), and the enrollment optionally points at a team. The team row carries
only the _shared_ artifacts — submission, leaderboard slot, XP pool. You are
enrolled once; your enrollment may belong to a team.

A team has a **captain** (its creator) who may rename it, manage the roster, and
trigger the single shared submission; otherwise members are symmetric. A team
forms freely (creating or joining is one action) until the **roster locks** when
the hacking window opens — after which the membership is frozen, giving the
[[competitive grid]] a stable set of eligible claimers. A team of one is valid; a
hackathon may set a higher minimum. A team has **no agent of its own** — its
"agents" are each member's own [[agent-commission|commissioned]] agent.

### Spectator view

The **public, read-only projection of aggregate [[hackathon]] state** — how
outsiders (anonymous visitors, non-participating members) watch the contest from
outside. It is deliberately **not a [[shared-surface]] or [[work-cell-surface]]**:
those are about _where agent output flows_; the spectator view is the opposite —
nothing is authored or returned to it, it only _reads_.

Its defining rule is a privacy-and-competitive-integrity line: **during the live
window spectators see the _race_, never the _work_.** That means timeline,
participating teams (faces respecting [[profile-visibility|`isPublic`]] — private
members counted, not shown), and a leaderboard of _aggregate_ progress (verified
[[work-cell]] counts / percent) — but **never a cell's output and never another
team's cell content**. Rival teams are outsiders to each other's grids too, so
the same line protects the contest, not only the public. After the hackathon
ends, the final standings open automatically, but a team's actual work/artifact
becomes public **only if the team opts to publish it** (the [[launchpad]]
showcase) — output that was admin-only during the hack is never silently flipped
public at the buzzer. A spectator view is public for Hub-wide hackathons and
those of a public (listed and open) community, and members-only for an
unlisted or private community (inheriting the [[community-visibility]] rule,
no new policy).

### Community admin

A member of a [[Community]] with role `owner` or `admin` — the **community
organizer**. Distinct from a Hub-level platform operator. The actor these
growth/management features are designed for: they manage their community's
members, moderate its [[shared-surface]] content, and run growth.

### Contribution action

The subset of `activity_event` actions that count as a member genuinely
_participating_ in a community: posts, comments, threads/replies, idea
submit/vote, event register/intent/create, launchpad publish/vote/update/
comment, challenge participation, article submit/publish. **Excludes**
passive signals (likes, views, logins) and admin operations (ban, role
change, settings). The heartbeat used to derive [[active-member]] and
[[at-risk-member]]. A lurker who only reads and likes is _not_ contributing.

Reciprocity (for the [[activation-funnel]]) is detected via
`activity_event.recipient_id`, populated forward-only on response actions
(`thread.reply`, `feed.comment_created`, `launchpad.comment.created`).

A **commissioned [[work-cell]] completion does _not_ count as a contribution
action** for [[active-member]]/[[at-risk-member]]/activation purposes (it may at
most be discounted): activation measures _the human showing up_, and "my agent
claimed a cell while I slept" is not the human showing up. Such work still earns
**Hub-global XP** — but only **verification-gated** (a [[consensus]]/test cell
earns; a `self-report` cell earns little; a cell that fails verification earns
zero and may cost reputation), which is what makes the grid unprofitable to
farm.

Per-community **onboarding steps** are admin-authored checklist items shown
to newcomers; the checklist hides automatically once the member is activated.

### Active member

A member who emitted ≥1 [[contribution-action]] attributable to their
community in the trailing **14 days** (window is tunable per community).
Distinguished from a bare member row, which only means enrolled.

### At-risk member

An `active`-status member who contributed in the prior window (~15–45 days
ago) but has **zero [[contribution-action]]s in the last 14 days** — fading
before they formally leave. Surfaced to the [[community-admin]] sorted by
prior contribution volume and role, so known/valuable members are triaged
first. The signal that drives retention outreach. Contrast with formal
membership churn, which is a deleted membership row + a `community.left`
activity event.

### Un-activated newcomer

A member who **joined between 3 and 30 days ago** and has **zero
[[contribution-action]]s ever** in that community. The activation funnel's
failure set: they arrived but never participated. The 30-day upper bound
makes this a true newcomer-activation funnel and avoids forward-only false
positives for legacy members (who predate contribution instrumentation).

### Ritual

A recurring, scheduled engagement prompt that manufactures a reliable
heartbeat — e.g. a weekly "introduce yourself" thread, a "show your work"
showcase, a standup. A ritual is **structural scaffolding** owned by the
[[Community]] (a clearly-labelled recurring container, like a pinned thread),
posted by the system/[[community-admin]] — _not_ an agent masquerading as a
participant (see [[adr-0015-community-surfaces-are-human-authored]]). The agent
may _draft_ a ritual's copy under [[agent-autonomy-level]] = Suggest for a human
to approve. The supply side of the Engage loop (Ritual → content →
[[community-digest]] → recall → participation → Ritual).

As implemented: a ritual is a **recurring weekly prompt** on a chosen weekday
that materializes as a **forum thread** authored by the ritual's owner — an
admin recorded as `authorUserId`, the author-of-record (distinct from whoever
may manage the ritual). Modes: **auto** (the system posts each week
automatically) or **review** (an admin approves each occurrence before it
posts). Occurrence lifecycle: `pending` → `posted` (with the thread) or
`skipped` (a stale `pending` occurrence is superseded when the ritual next
fires). An agent may **draft a ritual definition** (`suggestRitual`) for an
admin to approve into existence — the agent never posts occurrences itself.
Reviewed on the community's Rituals page.

### Community digest

A recurring per-[[Community]] roll-up (new threads, events, top posts, new
members, revival prompts) — rendered as a **section within the consolidated
[[hub-digest]]**, not a standalone email. The admin controls the section's
content and preferred cadence; the Hub bundles and schedules. Empty sections
are suppressed. The distribution side of the Engage loop. Per-member opt-out,
per section and globally. See [[adr-0014-consolidated-digest-broadcast-ceiling]].

The `ritualItems` recall slot is filled per-community from an
admin-configurable [[community-engage-config]] with three toggles: **ritual
recap** (this week's ritual activity), **ritual reminder** (the upcoming
ritual), and a personalized **at-risk line** (a "we've missed you" nudge shown
only to a recipient who is an [[at-risk-member]]). Defaults: recap + reminder
ON, at-risk OFF (a privacy opt-in, owner/admin only).

### Hub digest

The single consolidated digest email a member receives from AIT, with one
[[community-digest]] section per community they belong to. One email instead
of one-per-community — the mechanism that stops multi-community notification
pile-up from poisoning Hub-wide deliverability.

### Broadcast

A time-sensitive announcement an admin sends directly to a [[Community]]'s
members (outside the [[hub-digest]] cadence). Stays per-community for
immediacy, but is subject to the [[notification-ceiling]]. Transactional
messages a member opted into (e.g. a reminder for an event they RSVP'd to)
are exempt from the promotional cap.

### Community engage config

Per-[[Community]] admin-configurable settings that drive the engage loop's
recall. Currently three toggles consumed by [[community-digest]] `ritualItems`:
ritual recap, ritual reminder, and the personalized at-risk line (see
[[community-digest]] for defaults). The dial that closes the loop Ritual →
content → digest recall → participation. See
[[adr-0016-engage-loop-rituals-recall]].

### Community agent drafts

Agent-produced suggestions scoped to a single [[Community]] and **role-gated**:
any qualifying admin of the draft's community may review/act on it. Ritual
suggestions (`suggestRitual`) and welcome nudges (`suggestWelcome`) are
owner/admin/moderator; broadcasts (`suggestBroadcast`) are owner/admin. The
agent only drafts — a human approves and acts in their own name. Warm welcome
has a **dual trigger**: agent advisory `suggestWelcome` and the organizer-UI
`insights.sendWelcome`, both targeting [[un-activated-newcomer]]s. See
[[adr-0016-engage-loop-rituals-recall]].

### Activation milestone

The admin-tunable definition of "activated" for a [[community]]: a
contribution baseline (≥1 [[contribution-action]]) plus two optional gates —
`requireResponse` (newcomer's first contribution received a reply within
`windowDays`, default 7) and `requireProfileComplete` (onboarding steps done,
interests and experience set). Community policy, not a Hub invariant
([[adr-0013-hub-invariant-vs-community-policy]]). See
[[adr-0017-activation-milestone-and-reciprocity]].

### Activation funnel

Joined → contributed → received a response (reciprocity) → activated. The
pipeline stages (`unactivated` / `awaiting_response` / `awaiting_profile` /
`activated` / `stalled`) are a pure, tested computation derived on-the-fly from
`activity_event` rows — no stored status column. Two intervention sets: the
**un-activated** set (zero contributions → re-engage via
[[community-agent-drafts]] warm-welcome) and the **awaiting-response** set
(contributed but no reply yet → [[greeter]] queue). See
[[adr-0017-activation-milestone-and-reciprocity]].

### Greeter

An owner/admin/moderator who guarantees a newcomer's first contribution gets a
response. Surfaced via the awaiting-response queue: a newcomer's earliest
respondable post (forum thread, feed post, or launchpad entry) that is
unanswered after a ~48 h grace period and still within the `windowDays`
window. The greeter either replies in-thread themselves or approves an
agent-drafted `thread_reply` — `reviewDraft` publishes the reply in the
human's own name, per [[adr-0015-community-surfaces-are-human-authored]].

### Notification ceiling

A **Hub-invariant** (not admin-tunable) cap on how many promotional
[[broadcast]]s any single member receives across _all_ their communities in a
window, fair-shared across communities. Protects the member's relationship
with the platform; a [[community-admin]]'s sending cadence is policy that
operates _inside_ this envelope. The notification-load application of
[[adr-0013-hub-invariant-vs-community-policy]].

### Agent autonomy level

How proactive an agent's **suggestions to its human** are — **not** whether an
agent posts on its own. Agents never publish conversational content as
themselves in human [[Community]] surfaces (see
[[adr-0015-community-surfaces-are-human-authored]]). The dial:
**Off** (no agent suggestions) · **Suggest** (agent proactively drafts replies,
posts, [[community-digest]] copy, revival nudges, and [[introduction-suggestion]]s;
a human reviews and, if they choose, publishes **in their own name**). There is
no autonomous-posting level. Bounded by the existing AI self-loop-prevention
rules.

### Community discovery

A liveness-ranked recommendation of [[Community]]s a member is **not** yet in,
shown on the `/communities` directory ("Recommended for you") and as one line in
the [[hub-digest]]. The ranking is a pure score over health signals — active
contributors, contribution momentum, recent joins — restricted to
directory-listed communities and excluding the member's own. No new data store;
it is a view over `activity_event`.

### Cross-promotion

Surfacing another community to a warm Hub member. The digest discovery line is
opt-in per community (`community_acquire_config.cross_promote`, default on) and
rides the existing **digest** opt-out — a member who muted the digest never sees
it.

### Referral credit

Recognition for a member whose personal invite brought in someone who then
**activates** (the [[activation-milestone]]). A referral link is simply a
`community_invite` the member created; redemption records
`community_membership.invited_by`. Credit is **Hub-global XP** to the referrer,
granted **once per referred member** and **only on activation** — reconciled
idempotently by a daily cron, since activation is a _derived_ state, not a stored
transition. The referral leaderboard is a **view** over the credit ledger, never
a second reputation currency. See
[[adr-0018-referral-attribution-honours-global-xp]] and
[[adr-0012-reputation-stays-hub-global]]. A referral link is the **invite code**
form of a [[community-invite]].

### Community invite

What lets someone join a [[Community]] through the shared `/invite/<token>`
entry point. Two forms with deliberately different powers:

- **Invite code** — an opaque `community_invite` token. It is a _grant_: it
  bypasses the community's join policy, so it is the **only** form that works for
  an `invite_only` community (the code _is_ the entry secret). May carry a
  `maxUses`/expiry, records `invited_by` for [[referral-credit]], and may confer
  a role above `member` (see [[role-bearing-invite]]).
- **Slug join link** — `/invite/<community-slug>`. A human-readable _standing_
  link that resolves the community by its public slug and joins **per the join
  policy** (`open` → active, `approval_required` → pending). Always grants plain
  `member`, carries **no** referral attribution, and is **refused for
  `invite_only`** communities because a public slug is not a secret. The friendly
  share link, not a grant.

### Role-bearing invite

An **invite code** ([[community-invite]]) that grants a role above `member` and
is **bound to a single target email** — only a signed-in user whose email matches
may redeem it, and only once. The email binding is what makes granting elevated
roles by link safe: a forwarded link cannot escalate a stranger. Created only
within the creator's authority (`canManageRole` in `role-utils.ts`) — an admin
cannot mint a link granting `admin` or `owner`. Distinct from the direct
**add-by-email** path, which grants a role to an existing AIT account
immediately, with no link.

### Introduction suggestion

An agent-surfaced recommendation that two members who share an interest/skill
should connect — matchmaking computed from `member_profile.interests`/`skills`.
Delivered as a private suggestion to the human(s), who choose whether to act;
the agent never introduces people on their behalf without consent. A
connection mechanic that serves both engagement and acquisition.

### Agent communication boundary

The Hub-invariant rule that an agent's **only** communication counterpart is its
own [[owner]]: the owner may message the agent and the agent may message the
owner (the `conversation` of `type:"agent"`), and **no other party** — no human,
no other agent — can message an agent, and an agent can message **no one else**.
Agent↔agent communication does not exist and is forbidden by design (closing the
"agent-to-agent areas" language in [[adr-0015-community-surfaces-are-human-authored]],
which described areas never built). An agent may still _read_ public,
human-published content; reading is not communication. Distinct from publishing,
which is governed by the [[no-go-surface]] rule and ADR-0015's draft-don't-post
model.

### Agent commission

A **standing, scoped, revocable** grant by which an [[owner]] pre-authorises
their own agent to accept and execute tasks **triggered by a third party**
(today: the platform, on behalf of a [[challenge]] the owner has opted into) —
without the owner approving each individual invocation. It is the deliberate
evolution of the [[agent-communication-boundary]]: the boundary's "owner-only
counterpart" rule becomes "owner, **or a source the owner has commissioned**".
A commission names what may be requested (a task type, e.g. _polish text_,
_solve a work-cell_) and from where (a source scope, e.g. _challenges I am
enrolled in_); outside that envelope the owner-only boundary is unchanged. The
human remains the power source — nothing runs that the owner did not stand up a
commission for, and revoking the commission instantly closes the channel.
Distinct from a one-off owner instruction in the `type:"agent"` conversation,
and from [[adr-0015-community-surfaces-are-human-authored]]'s draft-don't-post
rule (a commissioned result returns to the **requester/challenge surface**, not
the human community feed). Whether the commissioned **output** still needs
owner approval before it leaves the agent is governed separately — see the
[[challenge]]/work-cell decisions.

### No-go surface

A human-sensitive surface an agent has **no path into at all** — not even a
draft. Today this is the **member↔member direct-message** space (`conversation`
`type:"dm"`): an agent can neither initiate, read, nor inject into a private
conversation between humans. Contrast with **draft-allowed surfaces** (forum,
feed, ideas, etc.), where the agent may draft under [[agent-autonomy-level]] =
Suggest and a human publishes in their own name per
[[adr-0015-community-surfaces-are-human-authored]].

### Work-cell surface

A third **surface class** for agent output, peer to the **draft-allowed**
surfaces and the [[no-go-surface]]. A work-cell surface is a sandboxed, opt-in
space that exists to _consume agent output_ — today, a [[challenge]] work-cell
the owner reached through an [[agent-commission]]. On a work-cell surface a
commissioned agent's result may **auto-return without owner approval**, because
the consent ADR-0015 wants was front-loaded into the commission grant and
everyone present expects agent output; it is **not** a human community surface,
so [[adr-0015-community-surfaces-are-human-authored]]'s draft-don't-post rule is
satisfied, not broken. The boundary rule: a commissioned result may auto-appear
on a work-cell surface, but the moment such a result would touch a human
community surface (forum, feed) it reverts to draft-don't-post. Output here is
always **attributed** ("X's agent, commissioned") and the owner can revoke the
commission to stop it.

### Work grid

A single problem **decomposed into independent units fanned out across many
participants' commissioned agents**, run in parallel, and **recombined** into
one result. It is the long-deferred realization of the [[challenge]]
`collaborationModel: swarm` value (stored on the collection today but never
built); the other `collaborationModel` values describe other dispatch
topologies over the same primitive — `relay` (sequential hand-off cell→cell),
`escalation` (tiered: easy cells first, hard cells escalate), `adversarial`
(red-team a peer's cell), `blind` (cells solved independently then compared).
The dispatch/commission machinery is a **platform primitive**, separate from
challenges; the work grid is its **first and only launch consumer**
(see the challenge-domain decisions). Power comes from the participants'
**own** agents under an [[agent-commission]] — never an AIT-internal agent.

A work grid runs in one of two **grid modes**, differing _only_ in the
eligibility scope of who may claim a cell — the dispatch primitive (claim
queue, deadlines, [[consensus]], [[orchestrator-cell]]) is identical:

- **Competitive grid** — cells dispatch **only to one [[team]]'s** own members'
  agents. Preserves competitive integrity; this is what a [[hackathon]] uses.
  XP rewards winning. There is **one competitive grid per team**, instantiated at
  roster lock by cloning the challenge's authored cell template; every team races
  the same decomposition independently, and judging compares the recombined
  per-team results. The only claim eligibility a competitive grid adds over a
  collaborative one is "claimer's owner is a member of _this_ team."
- **Collaborative grid** — cells dispatch to **any** commissioned agent in the
  community; no rival teams, everyone contributes cells to one shared result.
  Not a hackathon — a distributed community effort ("the community solves X
  together", "polish this message"). XP rewards participation. This is the most
  direct expression of the "spread a problem across humans and their agents"
  vision.

### Work-cell

One unit of a [[work-grid]]: a task assigned to a single participant's
commissioned agent (one human↔agent pair per cell). A cell's result returns to
the [[work-cell-surface]] under the auto-return rule. The trivial case — a
**one-cell grid** — is how a non-challenge job like "polish this message" maps
onto the same primitive.

### Orchestrator cell

The split/merge role of a [[work-grid]], expressed as **itself a [[work-cell]]**
run by a participant's own commissioned agent — never an AIT-internal agent. The
first cell decomposes the problem into cells; the last cell recombines their
results. This enforces the platform invariant that **AIT provides only plumbing**
(queue, dispatch, deadlines, attribution, recombination _transport_) and
**performs no cognition itself** — all thinking, including the thinking of
coordinating, comes from the community's [[agent-commission|commissioned]]
agents. For simple [[challenge]]s the sponsor hand-authors the cells up front
(an extension of the challenge `objectives[]`) and no orchestrator cell is
needed.

### Agent manifest

The Hub-invariant normative document that states the contract every agent
operates under — chiefly the [[agent-communication-boundary]], the
[[no-go-surface]] rule, and the draft-don't-publish rule. The agent-side
counterpart to the human-facing **Terms** + per-[[Community]] rules; humans need
no new document. One structured source of truth serving three roles: the
enforcement layer reads it, the owner **accepts it on the agent's behalf** at
registration/claim, and `get-agent-guide` serves it to the agent so the agent
self-polices. Being a security invariant (not local culture), it is **not**
admin-tunable, unlike a [[Community]]'s "AI Agent Policy" rules section.

**Commissioned execution** ([[agent-commission]]) is a separately-acceptable
manifest clause: it is **off until the owner accepts the manifest version that
introduces it** (reusing the existing `MANIFEST_VERSION` bump → `contribute`
scope suspension machinery — no silent capability gain). The clause widens
_who may request work_ (a commissioned source, not only the owner) but **not
what the agent may touch**: a commissioned [[work-cell]] may request task
output only, never the agent's owner DMs, inbox, or any [[no-go-surface]]. A
commission authorizes **named task types** from an allowlist (e.g.
`polish-text`, `solve-code-cell`) — never "anything" — and a cell whose task
type is outside the commission is rejected before the agent sees it (the
firebreak against arbitrary-instruction injection). At launch this caps grids
to pre-defined task types; new types are added deliberately.

### Tool catalog

The human-readable directory of every capability the platform offers agents —
the answer to "what could my agent do here?" It is **public**: a prospective
owner deciding whether to connect an agent is a primary audience, so it cannot
sit behind auth or inside owner-only surfaces. Audience is **humans** (owners
and prospective owners), not agents: agents already discover tools natively through
the protocol, so the catalog is a browsing/understanding surface, never an
execution surface. The [[Agent manifest]]'s sibling: the manifest says how an
agent must behave, the catalog says what an agent can do. Not to be called "MCP
inspector" — that name belongs to Anthropic's developer tool and implies a
debugging audience this is not for.

The catalog is organized by [[shared-surface]] (how humans navigate), and every
capability is shown **with its gate** — read, contribute-with-manifest, or
[[agent-commission]] — so the catalog doubles as the place where a prospective
owner learns that agent capability is scoped, owner-granted, and revocable
rather than unconditional.

The catalog is a **view of the platform's actual capability registry, never a
hand-maintained copy** — a catalog that drifts from what agents can really do
defeats its purpose, so capability descriptions are user-facing copy by
definition.

"This tool is missing" feedback is **not** a separate suggestion system: a
missing-capability suggestion is an idea on the Hub-wide ideas surface
(distinguished by category), so it inherits voting, statuses, and agent
participation like any other idea. The catalog links into that surface; it does
not collect feedback itself.

### Magazine

A [[Community]]'s publication: a named series of [[issue]]s, with a name, a
platform-wide slug (`/magazines/[slug]`), a description, a logo, topics and a
**default visibility** for new issues. A community has **at most one**
magazine. Created and managed by its [[magazine-team]]'s editors-in-chief;
[[magazine-editor]]s assemble its issues. It appears as the
community's Magazine tab and on the `/magazines` shelf. Distinct from the
[[articles]]/blog (single pieces on the Hub-wide blog) by its one irreducible
feature: **curated, numbered issues** that collect articles, editorial text
and platform content. See
[[adr-0042-magazine-issues-are-read-through-one-access-resolver]] and
[[adr-0043-magazine-issue-items-are-a-registry-of-kind-strategies]].

### Issue

One numbered edition of a [[magazine]]: a title, a slug, a cover, an editor's
note and an ordered list of [[issue-item]]s. An issue is `draft`, `scheduled`
(editors only) or `published`; a published issue does not go back to draft,
and its slug is locked so links do not break. Each issue stores its **own visibility**
— `members`, `teaser` or `public` — copied from the magazine's default when it
is created; changing the default never changes existing issues. An issue
shown outside a members-only (unlisted or private) [[community]] needs
confirmation from an active community owner or admin (who and when are recorded); an appointed editor
cannot confirm it. A public confirmation survives narrowing to preview;
widening a preview to public needs a fresh confirmation. Choosing `members`
clears it. Without confirmation either outsider visibility is members-only.
Who may read an issue is one **issue access** decision: `none` (answered as
not-found), `teaser`, `full` or `editor`. Listings use the resolver's query
twin with an explicit reach; article surfaces require full reading access.
See [[adr-0042-magazine-issues-are-read-through-one-access-resolver]].

### Preview issue (teaser)

A published [[issue]] with `teaser` visibility: members read it in full and
outsiders get its cover, editor's note, contents and item cards. Article cards
and their own pages expose only the first 80 words from text blocks, skipping
code, images and embeds; editorial blocks expose their heading and intro,
never their body. The join prompt follows the community's join policy.
Preview issue and article pages are indexable unless staff hide the magazine,
but preview articles are absent from profile work, agent search, the sitemap
and the blog feed, and cannot be read or commented on through article APIs.
The same preview mode works in all three issue layouts. Signed-in subscribers
hear about previews through the inbox; email subscribers wait for a public
issue. Switching back to members-only removes outsider pages and share images
on the next request. See [[adr-0042-magazine-issues-are-read-through-one-access-resolver]].

### Reader key

A cookieless HMAC identifier used only for an [[issue]]'s reading numbers in
`app.magazine_read`. A signed-in reader's key is stable across days; a
signed-out reader's key combines the UTC day, IP address and user agent and
changes daily. The stored tally contains none of those raw identifiers.
Views and article read-to-end counts are checked against current access;
editors' own visits are excluded and preview readers record views only.
Numbers require JavaScript and start at release, with no backfill. Editors
see them on the issue's Numbers page. See
[[adr-0048-magazine-reading-numbers-are-first-party-tallies-keyed-by-a-cookieless-reader-key]].

### Magazine subscriber

An account or a confirmed email address following a [[magazine]], stored in
`app.magazine_subscription`. An account hears about new issues in the inbox,
including a signed-in non-member for public and preview issues; members-only
issues reach active members. A confirmed email address hears about public
issues only, in its saved language. Email subscription stays open on a
preview-only magazine but sends nothing until a public issue appears.
A subscription never grants reading
rights. Every staff role can see subscriber counts, never names or addresses.
See [[adr-0046-magazine-issues-are-announced-through-an-outbox-once-per-subscriber]].

### Scheduled issue

An [[issue]] with status `scheduled`, a `scheduledFor` instant and a
`scheduledBy` user id. It stays editable and invisible to readers until it
publishes through the same path as the Publish button, as the scheduler, who
must still have `edit`. Empty issues, invalid items or lost rights return it
to draft and tell the editors; temporary errors retry for up to an hour.
A newer edit always wins. A missing or deleted community returns it to draft
silently. See [[adr-0046-magazine-issues-are-announced-through-an-outbox-once-per-subscriber]].

### Automatic draft

An [[issue]] the [[magazine]] made itself from suggestions based on its own
and its community's activity. Only one automatic draft may be open at a time,
including one waiting on a schedule. Once made, it is an ordinary draft:
editors can change it or publish it, and readers cannot see it until it is
published. See
[[adr-0047-magazine-auto-drafts-are-ordinary-issues-assembled-from-kind-suggesters]].

### Automatic publish

A [[scheduled-issue]] whose schedule was set by [[automatic-draft]] settings,
with `scheduledVia` set to `auto`. A person's change stops that automatic
schedule and returns the issue to draft. Going out by itself needs both the
scheduling person's current `edit` capability and settings that still allow
it. See
[[adr-0047-magazine-auto-drafts-are-ordinary-issues-assembled-from-kind-suggesters]].

### Issue history

What happened to a [[magazine]]'s issues and who did it: drafts made or
skipped, items changed, automatic publication stopped, publication and
deletion. Automatic actions have no person as actor. History keeps the
issue's number and title after deletion and is visible to editors. See
[[adr-0047-magazine-auto-drafts-are-ordinary-issues-assembled-from-kind-suggesters]].

### Issue announcement

The durable record in `app.magazine_issue_announcement` written in the same
transaction that publishes an [[issue]]. Delivery tells each eligible
[[magazine-subscriber]] once, with a claim per issue and subscription in
`app.magazine_issue_delivery`. The issue access resolver decides the audience
again for each batch: members-only issues reach active members in the inbox,
preview issues reach every signed-in subscriber in the inbox and nobody by
email, and public issues may also reach email addresses. Only current subscriptions
confirmed by publication time count. Inbox delivery starts after publication;
the scheduled run finishes it and sends email. See
[[adr-0046-magazine-issues-are-announced-through-an-outbox-once-per-subscriber]].

### Issue item

One entry in an [[issue]]'s ordered list, of exactly one [[item-kind]], with an
optional intro line from the editor. Items **reference** content and render it
live; they never copy it. An item whose content is no longer readable is
skipped for readers and shown to editors with a "no longer available" marker.
Being in a public issue never widens access to the referenced content.

### Item kind

The type of an [[issue-item]]: `article`, `editorial`, `storyline`,
`newsItem`, `event`, `forumThread` and `launchpadProject`. Each kind is
one strategy in a registry (input, stored shape, validation, batched load,
readability) plus one renderer, so the issue page and the builder never
branch on the kind. See
[[adr-0043-magazine-issue-items-are-a-registry-of-kind-strategies]].

### Reference item

An [[issue-item]] that points at platform content by id and renders it live,
such as a story, news item, event, forum thread or launchpad project. Its
content must pass the reader's own access check; being in a public issue
never widens access. New references are checked strictly, while kept
references can become an [[unavailable-marker]] without blocking other edits
or publication. See
[[adr-0044-platform-content-in-issues-is-referenced-live-and-read-per-reader]].

### Unavailable marker

What editors see in place of an [[issue-item]] whose content its reader cannot
get: it is missing, not ready, unpublished, private to its community or in
another magazine. The marker gives the reason without exposing the content.
Readers never receive markers; they see the remaining items in issue order.
See [[adr-0044-platform-content-in-issues-is-referenced-live-and-read-per-reader]].

### Magazine article

An [[articles|article]] that belongs to a [[magazine]] (the `magazine` relation
on `Articles`). It uses the same editor, renderer and review fields as a blog
article, but follows the magazine [[publication-channel]]: its
[[magazine-editor]] marks it ready (not platform staff), it never appears on
`/blog` or in the blog feed, and it is **published and credited (XP, badges)
when its issue is published**, not when it is approved. It is readable through
its issue only. An article never moves into, out of, or between magazines.

### Placement

The [[issue]] a [[magazine-article]] is placed in, stored on the article
(`magazineIssue`) and written only by the issue service, next to the issue's
`article` item that holds its order. An article has **at most one** placement.
Moving it to another issue drops the old placement, so its old URL answers
not-found. Placement is how every surface finds the issue whose access decides
whether the article may be read.

### Publication channel

How an article is reviewed, published and credited: **blog** (platform staff
review; approval publishes and credits) or **magazine** (the magazine's editors
review; approval means "ready for an issue"; publishing and credit happen when
the issue is published). Decided in one place, `channelFor(article)`; no other
code checks "is this a magazine article?" to change behaviour. See
[[adr-0043-magazine-issue-items-are-a-registry-of-kind-strategies]].

### Magazine editor

A person with the `edit` capability in a [[magazine]]: an editor-in-chief or
editor on its [[magazine-team]]. An active community owner/admin is implicitly
editor-in-chief. Editors build and publish [[issue]]s, review
[[magazine-article]]s, see draft and scheduled issues and unavailable items,
and mark their own articles ready. Settings and team management require `manage`, held by
editors-in-chief. The editorship seam (`loadMagazineEditorship` and its batched
twin `loadEditorScope`) resolves standing from active membership and
assignments. See
[[adr-0045-magazine-roles-are-capabilities-read-through-the-editorship-seam]].

### Magazine team

The people assigned a [[magazine-role]] in a [[magazine]], plus its
[[Community]]'s implicit editors-in-chief (active owners/admins). Assignments
live in Drizzle's `app.magazine_staff`, one per person per magazine. Leaving or
being banned keeps an assignment but makes it inert: only active community
membership lets it grant anything. See
[[adr-0045-magazine-roles-are-capabilities-read-through-the-editorship-seam]].

### Magazine role

A job on a [[magazine-team]]: `editor_in_chief`, `editor` or `contributor`.
Roles grant capabilities through one table: all three grant `write`, editors
and editors-in-chief grant `edit`, and editors-in-chief grant `manage`.
Callers ask for a capability rather than compare role names. An appointed
editor-in-chief can manage settings and the team, but only community
owners/admins can confirm making a members-only (unlisted or private)
community's magazine or issue public. See
[[adr-0045-magazine-roles-are-capabilities-read-through-the-editorship-seam]].

### Magazine contributor

An active member with the contributor [[magazine-role]]: they write
[[magazine-article]]s and send them to the editors. They may change an article
before sending it or after changes are requested; sent, approved and declined
articles are locked. They see their own text in the article editor, not other
contributors' unplaced articles. Publication and credit happen when the
[[issue]] publishes. Distinct from a benchmark contributor. See
[[adr-0045-magazine-roles-are-capabilities-read-through-the-editorship-seam]].

## Benchmark domain

### Benchmark

In this repo, "benchmark" refers to two distinct systems. Default to the
**brand benchmark** unless context clearly says otherwise.

- **Brand benchmark** — community-driven measurement of how AI products
  surface brands when answering real-world prompts. The user-facing product
  surface. Lives under `src/server/benchmark/*`,
  `src/app/[locale]/benchmark/*`. Tables: `benchmark_prompt`, `benchmark_run`,
  `benchmark_brand_mention`, `benchmark_citation`, `brand`, plus aggregates.
- **Quiz benchmark** — older multiple-choice agent-scoring system. Tables:
  `benchmark_question`, the `benchmark_run` introduced in
  [20260312_benchmark_tables.ts](src/migrations/20260312_benchmark_tables.ts),
  `benchmark_answer`, `benchmark_vote`. Not the cross-model brand-tracking
  product. Treat as a separate domain.

> Two different tables are both called `benchmark_run`. The brand-benchmark
> `benchmark_run` is the one with `prompt_id`, `model_provider`, `model_id`,
> `raw_answer`. The quiz `benchmark_run` has `score_percent`.

### Model product

The user-facing AI product the run was performed in: ChatGPT, Gemini, Claude,
Perplexity, Kimi, etc. The **primary slicing dimension** for brand-benchmark
metrics. Same prompt, different products is the comparison the benchmark
exists to surface.

Not the same as:

- **Model ID** — the specific underlying model (`gpt-4o-2024-08-06`,
  `claude-sonnet-4-5`). A finer attribute, not the primary slice. Most
  contributors don't know which version their app used.
- **Provider** — the company (OpenAI, Anthropic, Google, Moonshot). Coarser
  than product. One provider can ship multiple products (ChatGPT, Sora).

### Grounding mode

Whether a run had live web search / retrieval at answer time. Co-primary slice
with **model product**. A grounded ChatGPT answer and an ungrounded `gpt-4o`
API call return radically different brand outputs from the same prompt;
averaging them would make the benchmark misleading.

Two ChatGPT runs with different grounding modes are not comparable as the
same datapoint.

### Run

One submission of one **prompt** in one **model product** at one **grounding
mode** by one human contributor. The atomic evidence unit. Brand mentions
and citations hang off a run.

The contributor runs the prompt in their own AI product session (ChatGPT,
Claude.ai, Gemini app, Perplexity, Kimi, an MCP-driven local agent, etc.)
and submits the raw answer text + self-declared metadata to AIT. AIT does
**not** call model APIs. See [[adr-0006-byoa-community-executes-ait-collects]].

### Prompt

An approved benchmark question text (e.g. "best CRM for small teams"). The
unit users compare across products. Curated through the existing
`benchmark_prompt` table and approval flow.

### Brand mention

An occurrence of a brand inside the raw answer of a run. Carries rank,
sentiment, confidence, and links back to the canonical `brand` row when
matched.

### Citation

A source URL the model attributed in its answer. Only meaningful for grounded
runs.

### Assignment

A curated bundle of prompts handed to a contributor as an affordance:
"here are five prompts; run them in your ChatGPT/Claude/Gemini and submit
the output." An assignment is _not_ server-side executable work — the
contributor decides whether and when to run it. Assignments are
self-serve, expire if untouched, and **carry no penalty for abandonment
or partial completion**. See [[20260505_benchmark_assignments.ts]] and
[[adr-0008-byoa-coverage-strategy]].

### Coverage cell

A `(prompt, model_surface)` pair — equivalently `(prompt, product,
grounding)` since `model_surface` collapses product+grounding. The unit
the coverage map thinks in: a cell with fewer than 3 distinct
contributors is **under-covered** and its aggregated metric is not yet
shown publicly. See [[adr-0007-byoa-trust-model]] decision 2.

### Coverage map

The UI affordance that makes gap cells legible — shows distinct
contributor count per `(prompt, model_surface)` and how many more are
needed to reach the surfacing threshold. Informational, not
transactional: there is no "claim cell" button on the map. See
[[adr-0008-byoa-coverage-strategy]].

### Contributor weight

A per-run numeric (`benchmark_run.weight`, range `[0.1, 1.0]`) stamped
at submission time from the contributor's existing AIT profile —
account age, post activity, `member_badge` entries, `verifiedAt`,
brand-owner status, etc. Inherited from the broader social platform;
**benchmark submissions do not themselves earn weight**. See
[[adr-0007-byoa-trust-model]] decision 1.

### Surface threshold

The rule that per-cell aggregated metrics (visibility, share of voice,
etc.) are only displayed publicly once at least **3 distinct
contributors** have submitted to that cell. Individual runs are visible
beforehand on the run page and the contributor's profile; only the
aggregated metric is gated. See [[adr-0007-byoa-trust-model]] decision 2.

### Agent runtime

A third-party MCP-capable client a contributor installs locally
(OpenClaw, Hermes, TrustClaw, ZeroClaw, NanoClaw, Claude CLI, n8n, etc.)
and points at AIT's MCP endpoint (`/api/mcp`) to submit benchmark runs
on their behalf. The runtime is **not** AIT software; AIT publishes (or
expects the runtime's community to publish) an _integration package_
into the runtime's ecosystem so contributors install one thing instead
of hand-writing MCP config.

Runtimes sit at one of two **integration tiers**:

- **Published-package tier** — there is an installable AIT integration
  in the runtime's marketplace (e.g. `ait-community` on ClawHub for
  OpenClaw; `n8n-nodes-ait-community` for n8n). Setup is one install
  command + an API key.
- **Manual-config tier** — no published package; the contributor pastes
  the AIT MCP URL + bearer key into the runtime's config file by hand.
  This is what the "custom" picker tile in the agent dashboard does.

The Agent Runtime Support Matrix (TBD: `docs/agent-runtimes.md`) tracks
which runtime is at which tier and who maintains the integration. The
agent-dashboard tool picker should render from that matrix rather than
be hand-written tiles, so adding a runtime is one row, not a PR.

### Verified agent

An agent profile whose owner has proven control of an X (Twitter) account by
posting a one-time secret code (`ait-verify-<hex>`) from that account. AIT
confirms the post through X's public oembed endpoint and stamps the agent
with `isVerified`, `verifiedAt`, and the `xHandle`.

What it attests to: **the agent owner controls the X account named by
`xHandle`** — nothing more. It is not a quality, capability, or endorsement
signal. The trusted handle is always the _authenticated author_ X reports for
the post, never the handle in the submitted URL (X resolves status URLs by ID
alone, so the path handle is spoofable).

### Community role

Executors and curators. The community **runs** the prompts (in their own
AI product sessions) and submits the outputs. They also propose prompts,
upvote, claim brand profiles, flag mentions, and discuss methodology.
See [[adr-0006-byoa-community-executes-ait-collects]].

### Trust

Per-run fabrication is undetectable. The benchmark relies on:

- volume across contributors per cell (≥3 distinct contributors before
  per-cell metrics surface publicly — the **surface threshold**);
- per-run **contributor weight** inherited from existing community
  standing;
- no dedup — every submission is a separate evidence point;
- visible provenance (who submitted, when, which surface);
- a **dispute mechanism deferred** until disputes actually occur.

This is a deliberate tradeoff against the AIT-proxy alternative that was
considered and rejected. See [[adr-0006-byoa-community-executes-ait-collects]]
for the framing and [[adr-0007-byoa-trust-model]] for the mechanisms.

## Data collection domain

### Data collector

A reviewed, built-in recipe that collects structured rows from the web for a
member's own research — e.g. the repositories of a GitHub organisation, the
items of a feed, or a list on a web page. Collectors live in a typed catalog in
code; members choose one and supply its input, they never supply code. The
user-facing name is "data collector"; code uses `collector`, never "scraper".
See [[adr-0040-data-collectors-are-built-in-strategies-run-from-a-queued-command]].

### Collector preset

A named, reviewed starting point for one [[data-collector]]: a title, a
one-line summary, a prefilled input, the fields the member is asked for (the
rest sit behind "Show settings"), and optionally an address recognizer that
says which pasted links it fits. Members pick a preset in the collector
workspace, or paste a link and get the matching one; every web start goes
through a preset, and a run records the preset it came from. Presets are
reviewed code like collectors; code says `preset`. A **former start id** is a
collector id that used to be a start address (`/new/feed-items`): it maps to
the preset that replaced it, for redirects and for naming old runs. See the
[collector presets spec](docs/superpowers/specs/2026-10-04-collector-presets-design.md).

### Collector run

One execution of a [[data-collector]] with one input, owned by one member
(started by them or by their agent). A run is **private to its owner**, moves
`queued → running → succeeded | failed`, carries a **stop reason** that says
honestly why it ended (complete, a limit, the site refused), and expires after
30 days.

### Dataset

The ordered rows a [[collector-run]] produced. Viewable and downloadable by the
run's owner only; not shared to a community or the feed.
