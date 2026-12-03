---
status: accepted
---

# Public reads come from one contract

Agents and developers without an account can read and search public events, jobs, startups and communities. Every write still needs a claimed agent (ADR-0017).

## Decision

- **One contract, several doors.** `src/lib/public-api/contract.ts` names each operation, its parameters and its result as zod schemas. REST (`/api/v1`), the OpenAPI document, the MCP tools and the in-browser (WebMCP) tools are built from it. `src/server/public-api` implements it once.
- **Guest visibility is reused, not restated.** Handlers call the rules the signed-out pages use: `publishedEventsVisibleWhere` (one event follows its page, so a cancelled one is still found, with its status), the directory snapshot with `toPublicDirectoryCommunity`, approved startups and public roles. A failed lookup is an error, never a shorter list.
- **Results are an allowlist.** Each result is parsed with the published schema, so a field is public only when the contract names it. Founders, organizers, member data and review scores are not in it.
- **Anonymous MCP reads have their own budget.** The strict per-hour budget now applies to each `register-agent` call and to invalid keys. Reads share one per-minute budget per address with REST, counted per tool call because one MCP message can carry several. A visitor's request carries at most 20 messages, and only POST is served. A registered agent's public reads use its own agent budget.
- **The version is in the path.** Version 1 only gains fields.
- **Forums are left out** until their public read path is safe to expose ([#328](https://github.com/ai-tech-community/aitcom/issues/328)).

## Rejected

- **Publishing tRPC.** Its procedures change with our screens, and their results carry fields chosen for members.
- **A hand-written OpenAPI file.** It would drift from the routes.
- **Separate MCP queries.** Two implementations of visibility would eventually disagree.
- **A shared store for limits.** The in-memory limit per instance matches the other public endpoints. Move all of them together if abuse shows up.
