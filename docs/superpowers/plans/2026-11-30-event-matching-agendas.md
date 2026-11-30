# Personal event agendas implementation plan

**Goal** — Give each selected attendee a personal schedule before the event, using the community’s existing matching profiles and the organizer’s program.

**Architecture** — Compute candidate pairs on the server, allocate meetings in a pure scheduling module, and store one booking shared by both participants. Read each personal agenda through an authenticated event endpoint.

**Stack** — TypeScript, Next.js, tRPC, Payload, PostgreSQL and Vitest.

## 1. Reuse community matching

- [x] In `src/lib/communities/matching.ts`, extract candidate enumeration from `findCommunityMatches` so scheduling can consume every eligible pair with its score and stable pair key. Preserve the ranked list and default limit for existing callers.
- [x] In `src/server/communities/matching.ts`, reuse the community’s active connection types, opt-ins and applicable pair exclusions. Restrict candidate inputs to selected community members. Return only identifiers and scores to the scheduler.
- [x] Extend `src/lib/communities/matching.test.ts` with a case where an attendee’s only match falls below the first 50 results. Verify both the original result cap and full scheduling eligibility.

## 2. Allocate the event schedule

- [x] Create `src/lib/events/matching-agenda.ts` and its adjacent unit test. Use half-open intervals. Merge overlapping program blocks, subtract them from the event window and generate complete rounds independently in each gap. Require a positive whole number of minutes and an event end time when networking is configured. Default to 10 minutes.
- [x] Model each booking choice as a pair and a round. Constrain each pair to one booking and each attendee to one booking per round. Prioritize first meetings, followed by second meetings, and use the existing match scores to break ties. Small searches compare whole schedules. Larger searches use maximum-weight matching per round and update each attendee’s priority after each round. The larger search can differ from a global multi-round optimum. Verify small fixtures against exhaustive enumeration and measure larger rosters in memory.
- [x] Cover the spec’s four-person fairness example, parallel meetings, an odd roster, no matches, adjacent program blocks, partial rounds and a networking-only event. Test deterministic results after reordering input.
- [x] For live edits, lock completed, underway and unaffected bookings at their existing times. Allocate displaced pairs using future free intervals and both participants’ locked bookings. Track canceled pairs separately. Verify a program edit that moves one meeting, leaves another untouched and cancels a third.

## 3. Persist and authorize agendas

- [x] Add event-scoped configuration, roster, program and meeting storage in `src/server/db/schema.ts` and a versioned migration under `src/migrations/`. Register the migration in `src/migrations/index.ts`. Existing events without configuration retain their ordinary event flow.
- [x] Connect organizer saves in `src/server/api/routers/events.ts` to a new `src/server/events/matching-agenda.ts` service. Authorize the organizer on the server and validate roster membership against the event’s community. Serialize concurrent edits per event. Save the program, replacement bookings and cancellation notifications atomically, using the previously committed bookings to avoid repeat cancellation notices on retries.
- [x] Expose the shared program and the authenticated participant’s own bookings. Derive the viewer from the session. Include meeting times and partner display identity. Keep profile answers and other attendees’ bookings out of the response.
- [x] Add mocked service tests for cross-community selections, unauthorized edits, personal agenda visibility, unchanged retries and notification of both partners on cancellation.

## 4. Connect the organizer and attendee experiences

- [x] Add `src/components/events/editor/matching-agenda-model.ts` and connect it to `event-editor.tsx` and `use-event-save.ts` in that directory. Support selecting community members, editing meeting minutes and adding timed activities on creation and subsequent edits. Show event-local times. Make a failed save retryable without creating a second event.
- [x] Render the chronological personal agenda on `src/app/[locale]/events/[slug]/page.tsx` for selected attendees before and during the event. Refresh the agenda after a program change. Show the shared activities even when the viewer has no matched meetings.
- [x] Add copy in `messages/en.json`, `messages/nl.json` and `messages/fr.json`. Extend the adjacent editor and event page tests for the default duration, a custom duration, empty program and attendee-specific display.

## Verification

Run `pnpm exec vitest run` with the exact unit test files added or modified in each task. Run `pnpm run typecheck` for the changed workspace. Use mocked persistence for local verification. Leave migration execution and integration tests to the normal release and CI workflows.
