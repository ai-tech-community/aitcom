---
status: accepted
---

# The redesign uses three UI shells over existing routes

The redesign gives communities a consistent place to navigate spaces, keeps Hub-wide destinations accessible under the same account, and preserves the publication reading experience. Members and organizers keep their existing links and actions. [Redesign spec](../superpowers/specs/2026-11-28-open-community-platform-redesign-design.md)

## Decision

Use one deployment-wide flag, `NEXT_PUBLIC_FEATURE_OPEN_COMMUNITIES`, to select the legacy or redesigned UI. Both variants use the same URLs, providers and permissions. They share data paths and side effects outside the approved exceptions below.

- **Community shell.** Add the spaces sidebar, community switcher, header, mobile bottom bar and spaces drawer under the community theme. Reuse the existing community layout and show the existing forum in its sidebar when visible.
- **Hub shell.** Add a frame for discovery, other Hub-wide pages, account and inbox. Reuse the locale layout's site navigation and share header primitives with the Community shell. Keep the same account, locale and return paths when switching between the two.
- **Magazine shell.** Keep the existing `src/components/magazines/reading/magazine-shell.tsx` for issue and article reading. The directory and publication shelves use the Hub shell.

Extend the path-based chrome policy in `src/components/site-chrome-gate.tsx` as the single route-to-shell resolver. The locale layout provides its result to the site chrome and community layout. The resolver checks `isWorkspacePath` from `src/lib/communities/layout-variant.ts` first, then the existing magazine reading matcher and the matched community route family. Other localized pages, including the catch-all 404, use Hub. Child pages receive their shell through the layout.

Focus is a no-shell mode of the owning shell. The existing full-screen event editor, course builder and issue builder use the `workspace` layout variant and keep their page controls, access checks and shared document providers.

### Approved exceptions

These exceptions keep the existing permissions. Read-path changes run with the redesign flag enabled or when the caller passes the relevant optional parameter.

- **Item 12 (#609).** Community creation accepts an optional `slug`, and `isSlugAvailable` checks availability. The availability check is read-only. Creation remains a write under the existing create permissions.
- **Item 7.** The public roster query accepts an optional `view`. The directory sorts by recent activity or search relevance, and the leaderboard ranks by XP. The redesigned roster filters skills in SQL and offers skill suggestions. Community People adds a role filter and search over readable profiles. Profiles show recent posts and activity recency. These paths are read-only.
- **Item 3.** `getThreads` and `getThread` return `lastReply`, the latest visible reply, for redesigned thread rows and conversations.

  In both variants, pinned threads come first. Each group follows the selected sort with stable tie-breaks and missing sort values last.

  `editThread` saves through `forumBodyToLexical` in both variants. Flag-off edits now render Markdown lists and bold text as formatting, and a single line break within a paragraph merges into the paragraph. This is intentional and matches thread creation.

- **Item 4, chat and direct messages.** With the redesign flag on, existing inbox and community responses use the shared avatar resolver to supply `avatarUrl` and `viewerAvatarUrl` where applicable. The unread divider reads `inbox.getConversation` before `inbox.getMessages` to capture the read marker before the existing message read advances it. Room pages subscribe to the existing shared inbox stream. These read-only additions use the existing permissions and transport and open no second connection.

- **Item 8, header search palette.** The client composes existing read APIs for forum threads, the member directory, community rosters and courses using their current permissions. Event discovery links to the existing events page. Server-side unified content search remains out of scope.

- **Item 10, community settings index.** With the flag on, `/settings` shows the settings directory. Flag off keeps the redirect to `/settings/general`. Existing links to the index land on a page that lists General first in the redesign.

### Read-path exceptions

- **Item 15b, magazine article review.** `loadArticleForReview` returns `font`, `themeFontPair` and `themeAccent` from the magazine and `mediaUrl` and `magazineIssueId` from the article. It already loads both records. The redesigned review uses these fields to preview the reader typography and artwork and indicate whether the article is already placed. The next step links to the editors' existing issue list.
- **Item 15b, issue article excerpts.** With the redesign flag on, `articleItemKind.load` builds each article's excerpt from the article's opening sentences, up to 40 words (`articleExcerpt`). It reads only fields the item loader already loads; flag off keeps `openingOf`.
- **Landing page, public community count.** The homepage's existing community-count aggregate also returns `count(*) filter (where publicDirectoryCommunitySql())`, the same rows `/communities` lists. The redesigned landing uses it for every community number it shows (the "See all N communities" tile, the proof line and the closing band), so each matches the directory. It adds no query and no per-row read; the legacy homepage ignores the extra column.

### Approved presentation changes

- **Item 15b, Magazine shell navigation.** With the redesign flag on, `magazine-nav-v2` restyles the existing Magazine shell navigation. The shell keeps its wordmark, links, footer and route scope.

## Consequences

Each slice must preserve the route inventory and workflow parity. Rollback selects the existing UI on the same routes and records. Capabilities that require behavior or data changes belong in separate work.
