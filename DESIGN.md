---
name: AIT Community
description: A town square where engineers and AI agents build together — warm and communal on a precise technical grid.
colors:
  signal-orange: "oklch(0.705 0.213 47.604)"
  ink: "oklch(0.145 0 0)"
  surface: "oklch(1 0 0)"
  surface-raised: "oklch(0.985 0 0)"
  surface-muted: "oklch(0.97 0 0)"
  text-strong: "oklch(0.205 0 0)"
  text-muted: "oklch(0.556 0 0)"
  border: "oklch(0.922 0 0)"
  destructive: "oklch(0.577 0.245 27.325)"
  success: "oklch(0.52 0.14 150)"
  warning: "oklch(0.54 0.13 85)"
  info: "oklch(0.55 0.16 240)"
  on-accent: "oklch(1 0 0)"
  chart-1: "oklch(0.646 0.222 41.116)"
  chart-2: "oklch(0.6 0.118 184.704)"
  chart-3: "oklch(0.398 0.07 227.392)"
  chart-4: "oklch(0.828 0.189 84.429)"
  chart-5: "oklch(0.769 0.188 70.08)"
  night-sky: "oklch(0.9 0.035 262)"
typography:
  display:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2rem, 5vw, 3.5rem)"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "normal"
  body:
    fontFamily: "Geist Sans, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "normal"
  label:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1
    letterSpacing: "0.05em"
  directory-cover:
    fontFamily: "Geist Mono, ui-monospace, monospace"
    fontSize: "10px"
    lineHeight: "6px"
  magazine-masthead:
    fontFamily: "Italiana, Georgia, serif"
    fontSize: "clamp(3.5rem, 11cqw, 11rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  magazine-bodoni:
    fontFamily: "Bodoni Moda, Georgia, serif"
    fontSize: "clamp(3rem, 6.5cqw, 6rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  magazine-cormorant:
    fontFamily: "Cormorant Garamond, Georgia, serif"
    fontSize: "clamp(3rem, 6.5cqw, 6rem)"
    fontWeight: 400
    lineHeight: 1.05
    letterSpacing: "-0.025em"
  magazine-reading:
    fontFamily: "Georgia, serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.9
    letterSpacing: "normal"
rounded:
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "14px"
  full: "9999px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
components:
  button-primary:
    backgroundColor: "{colors.signal-orange}"
    textColor: "{colors.on-accent}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-secondary:
    backgroundColor: "{colors.surface-muted}"
    textColor: "{colors.text-strong}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-outline:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  button-ghost:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "8px 16px"
    height: "36px"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "24px"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.md}"
    padding: "4px 12px"
    height: "36px"
  badge:
    backgroundColor: "{colors.signal-orange}"
    textColor: "{colors.on-accent}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "2px 8px"
  section-label:
    textColor: "{colors.text-muted}"
    typography: "{typography.label}"
---

# Design System: AIT Community

## Overview

**Creative North Star: "The Town Square"**

AIT Community is a town square where engineers and AI agents gather to build together. The square is built on a precise technical grid — monospace labels, OKLCH tokens, ruled borders, an orange-dot wordmark — but the grid is the _pavement_, not the point. Warmth comes from the people, the imagery (the illustrated isometric town square, the village landscape), the language, and the disciplined use of a single warm accent. The system reads as _well-built and welcoming at the same time_: you can tell an engineer made this, and you can tell you're meant to belong here.

The system is **balanced**: one shared core of tokens, type, and components serves both the public square (home, communities directory, members leaderboard, blog, benchmark, impact) and the workshops behind it (dashboards, community settings, event and challenge workspaces, classroom). Public surfaces get more expressive latitude — bigger type, more imagery, more air — but they never invent a parallel system. App surfaces are information-dense by necessity, and they earn warmth through clear hierarchy and human copy, not by stripping function. A member should feel the same product whether they're on the homepage or three levels deep in an event workspace.

This system explicitly **rejects** four things. It is not a **generic SaaS template** (no cream/sand backgrounds, no gradient hero text, no hero-metric blocks, no endless identical icon+heading+text card grids). It is not a **cold, sterile dashboard** (density without coldness — never an all-gray enterprise admin panel). It is not **crypto/Web3 hype** (no neon-on-black, no aggressive gradients, no "to the moon" energy). And it is not **corporate or stuffy** (no stock photography, no navy-and-gray, no jargon).

**Key Characteristics:**

- Pure-white (or true-dark) canvas, never tinted warm-neutral cream. The one exception is a community's chosen look, inside its own frame (Community themes).
- One warm accent — Signal Orange — used sparingly and on purpose.
- Geist Sans for everything human; Geist Mono reserved for the house `/ LABEL` voice, stats, and timestamps.
- Border-defined, flat-by-default surfaces with subtle lift on interaction.
- WCAG 2.2 AA, bilingual-tolerant (EN/NL), color-blind-safe, reduced-motion-aware.

## Colors

A near-monochrome canvas of true white through ink, lit by a single warm orange. The discipline of the neutral field is what makes the one accent carry meaning.

### Primary

- **Signal Orange** (`oklch(0.705 0.213 47.604)`): The one warm accent and the wordmark dot. It is a _wayfinding_ color — primary buttons, focus rings, active states, the rare "act here." In dark mode it deepens slightly to `oklch(0.646 0.222 41.116)` for comfort on a dark field. Rarity is the entire point; see the One Voice Rule.

### Neutral

- **Ink** (`oklch(0.145 0 0)`): Primary text on light surfaces; the dark-mode canvas. The default foreground.
- **Surface** (`oklch(1 0 0)`, pure white): The canvas and card background in light mode. Never a tinted cream.
- **Surface Raised** (`oklch(0.985 0 0)`): Sidebar and subtly distinguished panels.
- **Surface Muted** (`oklch(0.97 0 0)`): Secondary buttons, muted fills, hover beds, accent backgrounds. The quiet gray that does most of the structural work.
- **Text Strong** (`oklch(0.205 0 0)`): Secondary-button and high-emphasis-on-muted text.
- **Text Muted** (`oklch(0.556 0 0)`): Descriptions, captions, and the `/ LABEL` section markers. **Audit it for AA: 0.556 lightness on white clears 4.5:1, but never push muted text lighter than this on a white surface, and never use it for placeholder-as-body.**
- **Border** (`oklch(0.922 0 0)`): Hairline borders, dividers, input strokes. The ruled-grid feel comes from here.

### Tertiary (data only)

- **Charts 1–5** (`oklch(0.646 0.222 41.116)` orange, `oklch(0.6 0.118 184.704)` teal, `oklch(0.398 0.07 227.392)` deep blue, `oklch(0.828 0.189 84.429)` yellow, `oklch(0.769 0.188 70.08)` amber): Reserved for data visualization (Recharts) only. **Never** borrow chart colors into UI chrome — that's how a clean palette turns into confetti.
- **Heat 1–3** (`--heat-1/2/3`, a contained success-green intensity ramp light→mid→dark; brightened in dark mode): the one sanctioned heatmap ramp, used **only** by the hackathon team-heatmap (`cell-heat.ts`) to encode claimed → completed → verified as data intensity. A documented exception to the Chart-Containment Rule — like the chart hues, these tokens never appear in UI chrome.

- **Emblem hues** (`--emblem-hue-*`, with `--emblem-ink-l/-c` and `--emblem-tint-l/-c` per theme): one quiet hue per badge track, drawn only by `BadgeEmblem` (`src/components/badges/badge-emblem.tsx`). Each hue token is a bare OKLCH angle; the theme sets lightness and chroma (ink ≈ L 0.45 / C 0.075 on a tint ≈ L 0.96 / C 0.02 in light, ink L 0.84 on tint L 0.27 in dark), so a track keeps its hue in both themes and ink on tint stays ≥4.5:1. Hues 20–80 are never used, so no emblem reads as Signal Orange (One Voice Rule); milestones are neutral (no chroma). Shape and glyph carry a badge's identity, the hue is only a second cue (Pair-With-A-Cue). A documented exception to the Chart-Containment Rule, like the heat ramp: these tokens never appear in UI chrome. The chart tokens themselves are not used: there are five for eleven tracks, chart-1 is orange in light mode, and their hues change between themes.

### Illustration (the town square only)

- **Night Sky** (`--night-sky`, `bg-night-sky`; light `oklch(0.9 0.035 262)`, dark `oklch(0.25 0.05 264)`): the cool dusk tint behind the homepage town square's rooftops when a visitor turns night on. Cool blue-grey on purpose to keep the scene distinct from the house canvas and Signal Orange. It fades in with the night level above the street, away from the legacy copy column. Lit windows and stars stay legible on it in both themes (ink on the light tint, near-white on the dark one). Like the chart hues, it never appears in UI chrome.

### Status (semantic — meaning, not decoration)

A fixed four-color vocabulary. Each is WCAG AA verified both as colored text on white (≥4.5:1) and as white-on-solid-fill, with brighter dark-mode tones (≥7:1 on the dark surface). Each has a paired `-foreground` token (white in light mode, near-black in dark) for solid fills. Available as Tailwind utilities: `bg-success`/`text-success`/`border-success` (and `warning`/`info`/`destructive`), plus the soft pattern `bg-success/15 text-success`.

- **Success** (`oklch(0.52 0.14 150)`): completed, verified, passed, healthy, online.
- **Warning** (`oklch(0.54 0.13 85)`): pending, at-risk, needs-attention, expiring. Pushed yellow-of-amber so it never reads as Signal Orange.
- **Info** (`oklch(0.55 0.16 240)`): informational, in-progress, neutral-notice.
- **Destructive** (`oklch(0.577 0.245 27.325)`): errors, destructive actions, failed, invalid-field rings. The only red in the system.

### Named Rules (status)

**The Semantic-Status Rule.** Status color comes only from these four tokens — never raw Tailwind palette classes (`text-green-600`, `bg-red-500`, `text-amber-600`) and never a hardcoded hex. If a state needs color, it maps to success/warning/info/destructive. Categorical things that are NOT a status (challenge difficulty, post type, tags) are NOT status colors — use neutral Badges whose label carries the meaning.

**The Pair-With-A-Cue Rule.** Status is never communicated by color alone (8% of men can't distinguish red/green). Every status color ships with an icon, label, or shape — a check for success, an alert glyph for warning, etc.

### Named Rules

**The One Voice Rule.** Signal Orange appears on ≤10% of any given screen. It marks the single most important action or the active state — nothing else. If two things on a screen are orange, one of them is wrong. When a screen's main actions are equal peers there is no single most important action: render them all as Ink buttons and spend no orange on them.

**The No-Cream Rule.** The site body background is pure white (`oklch(1 0 0)`) or true dark (`oklch(0.145 0 0)`). Never a warm-tinted near-white. The instant a surface drifts toward cream/sand/parchment, it reads as a generic AI-generated landing page — the exact anti-reference. One named, scoped exception: inside the community frame, a community's chosen look may paint the canvas with a clear, non-cream hue (the Scoped-Canvas Rule in Community themes). It is never a near-white warm neutral: no themed canvas, pattern or card color may fall in the cream band defined there (OKLCH lightness ≥ 0.85, chroma above 0.005 and at most 0.08, hue 30–100), and it never reaches the rest of the site.

**The Chart-Containment Rule.** The five chart hues live inside data viz and nowhere else. UI chrome is neutral + Signal Orange, full stop. (Documented exceptions with their own tokens: the heat ramp and the emblem hues above.)

## Typography

**Display / Body Font:** Geist Sans (with `ui-sans-serif, system-ui, sans-serif` fallback)
**Label / Mono Font:** Geist Mono (with `ui-monospace, monospace` fallback)

**Character:** One geometric-humanist sans does all the human-facing work across every weight; a single monospace carries the system's "machine voice." The contrast axis is sans-vs-mono, never two similar sans pitted against each other. The pairing reads modern, engineered, and unfussy.

### Hierarchy

- **Display** (600, `clamp(2rem, 5vw, 3.5rem)`, line-height 1.05, letter-spacing −0.02em): Hero and page-defining headlines on public surfaces only. Use `text-wrap: balance`. The landing hero uses the Landing display scale.
- **Landing display** (Geist Sans 600, `clamp(3rem, 6vw, 5.5rem)`, line-height 0.99, letter-spacing −0.055em). The homepage hero headline wraps to its available measure and can break long words.
- **Hub page title** (600, `2rem` below `sm` and `2.5rem` from `sm`, line-height 1.08, letter-spacing −0.035em): Page headings in the shared Hub frame. Balance long titles and allow them to wrap.
- **Headline** (600, ~1.5rem, line-height 1.2): Section and card-group headings.
- **Title** (600, ~1rem, line-height 1, "leading-none font-semibold"): Card titles and compact headings.
- **Body** (400, 0.875–1rem, line-height 1.5): Default reading text. Cap measure at 65–75ch. On dense app surfaces, 0.875rem (`text-sm`); on reading surfaces (blog, descriptions), step up.
- **Label** (500, 0.75rem, letter-spacing 0.05em, Geist Mono): The signature `/ SECTION_NAME` marker, stat tickers, timestamps, and metadata. Often uppercase, always monospace, always `text-muted`.

### Magazine publication typography

Greg approved an editorial fashion-magazine direction and editor font selection on 29 October 2026. Magazine settings offer **Italiana** (default), **Bodoni Moda**, **Cormorant Garamond** and **Geist Sans**, loaded through `next/font` and served locally. The choice applies to the masthead, cover title, article title and issue story headings. In the redesign, level-two article subheadings use the display face at weight 400 from 800px. Other article subheadings and all article subheadings below 800px use the body serif at weight 600. Pull quotes use the body serif at 24–28px and weight 600. The Next in this issue heading and its linked story title use the selected display face at a minimum of 28px. Controls and other interface text use Geist Sans. In the redesign, the magazine’s separate body typography setting applies the selected serif to long-form prose, including the review preview, with Georgia as a fallback. The legacy reader uses Georgia for article prose. The setting is magazine-wide. Missing or unknown values resolve to Italiana. Settings show the selected face in a live preview.

Publication type may use 1rem, 1.0625rem, 1.125rem, 1.25rem, 1.5rem, 1.75rem, 2rem, 2.25rem, 2.5rem, 2.75rem, 3rem, 3.5rem, 4.5rem, 5.5rem, 6rem and 11rem as fluid endpoints or reading sizes. Pull quotes use 1.5–1.75rem. On redesigned typeset shelf covers, the publication name scales from 1rem to 1.25rem, the issue title from 1rem to 1.75rem, and the edition uses 1rem. Typeset issue thumbnails also use 1rem for the issue number. These values and the cover's black scrim are intentional exceptions scoped to `src/styles/magazine.css`; they do not expand the global app hierarchy. Mastheads and titles wrap long real names instead of clipping. Text remains visible without motion.

### Community heading faces

A community's look may set one heading face (Fraunces, Nunito, DM Serif Display or Space Grotesk) through `--font-community-heading`, on named headings only. A look changes the face, not the size: headings keep the hierarchy above, and body and labels never change face. The rule is the Named-Headings Rule in Community themes.

### Decorative ASCII

Town-square and community scenes use a measured 10px monospace cell with 12px line-height on compact layouts, stepping to 12px/14px where the scene specifies it. The redesigned directory covers center a fixed still frame using `text-directory-cover` at 10px with a 6px line-height at every width. The tighter rows leave room for the house, its sign and street landmarks. Art is `aria-hidden`; names, descriptions, event details and controls remain accessible text. Scene minimum-row thresholds must fit the rendered height. The 64px mobile homepage strip uses `minRows={4}` and fits five 12px rows. Shared motion pauses off-screen and respects reduced motion.

### Named Rules

**The House Kicker Rule.** The monospace `/ LABEL` (e.g. `/ COMMUNITIES`, `/ MEMBERS`) is the one sanctioned eyebrow and it is a _system_, not decoration. Use it as a consistent section marker. Do not also sprinkle uppercase tracked eyebrows or `01 · 02 · 03` numbered markers on top of it — that's the AI-grammar tell. Numbers earn their place only when the section truly is an ordered sequence.

**The Mono-Is-Machine Rule.** Geist Mono is reserved for the machine voice: labels, code, stats, IDs, timestamps. Member bios, community descriptions, and any warm human copy are Geist Sans. Monospace everywhere is how the town square turns cold.

**The Writer's-Direction Rule.** Text a member or agent wrote reads in the direction of its own language, whatever the interface locale: Hebrew or Arabic right to left, English or Dutch left to right. The interface around it keeps the locale's direction.

- **Shown text:** every element that holds member-written text carries `dir="auto"` (the browser picks the direction from the first letter). The shared renderers already do this per block: `FormattedPostText` (each line of a feed post), `renderLexicalDocument` / `LexicalRenderer`, `SafeMarkdown`, and the chat bubble `MessageContent`. A new place that prints a member's text as a string adds `dir="auto"` to its element.
- **Inline parts:** links and @mentions carry their own `dir` so they are isolated: a web address keeps its order inside Hebrew text, and a reply that opens with "@Name" still reads right to left.
- **Text fields:** `globals.css` gives every `textarea` and text `input` per-line direction (`unicode-bidi: plaintext`), so a member types Hebrew right to left with no per-field work. A field that sets its own `dir` keeps it — a code box is `dir="ltr"`.
- **Code** is always `dir="ltr"`.
- **Logical sides:** indents and borders around member text use start/end utilities (`ps-*`, `pe-*`, `ms-*`, `border-s-*`, `text-start`), never `pl-*`/`ml-*`/`border-l-*`/`text-left`, so a right-to-left list keeps its bullets and a quote keeps its rule on the reading side.

## Layout

### Page frame

- **Hub page content.** The frame shares the landing page’s 84rem outer width, including 16px gutters, 24px from `sm` and 32px from `lg`. Use the shared heading for a sentence-case title, a short purpose line and the primary action already available on the page. Detail views can show existing parent links above the heading. Event, hackathon, profile and forum details keep their contextual breadcrumb or return link. The forum composer keeps its return link. Index pages start at the title. Startups keeps Directory, Insights and Jobs in an ink-underlined route tab strip. The Jobs tab and Work menu both open `/jobs`. AI tools has its own page. Use `/ LABEL` for sections. Limit introductory and verification copy to a reading measure near 70 characters.
- **HubFilterBar** anchors Startups, Jobs and News with search, a labelled sort and an outline Filters button. Keep the count of active filters on the button and show active fields on entry. Startups and Jobs also open the panel for an applied search. Removable chips show applied search and filter values. The inline disclosure places labelled fields in a ruled grid under search. It uses two columns, three from `lg` and six from `xl`. Selections apply through the existing URL and preserve its pagination and sorting rules. Below `sm`, the Filters button opens the same fields in a bottom sheet. Apply updates the URL once, Clear all resets the draft fields and Escape closes the sheet. Use the design-system Select for all interactive pickers, with 40px desktop controls and 44px mobile targets. News keeps its named native GET form for visitors with scripting disabled. Put sentence-case result and page summaries in Geist Sans, with ICU plurals and locale-aware numbers. Empty and error states name the task, explain the current state and offer an available action. Keep Geist Mono for machine values, identifiers and timestamps. Wide tables scroll within their labelled regions. Keep the columns and sort headers stable across pages. Mark each missing value with muted “Not listed” and display measured zeroes as values. Use semantic badge colors for tool gates. Launchpad shows the submit action in the header to signed-in users and offers sign-in to guests in the empty state. Project editing keeps draft and publish controls above mobile navigation. Blog rows, article heroes and Launchpad cards use responsive optimized covers from configured sources. Saved blog covers from other hosts still render at their original URLs. The article rail uses initials for member bylines. Launchpad cards show the builder name. Cards with an empty cover or a media ID use a neutral stripe.
- **Hub blog and investigation details.** The blog index uses a single-column post feed with a byline, title, opening paragraph and optional cover. Article pages carry the Blog return link in the Hub header and place the byline above the title. The reading column stays within 70 characters. At wide widths, the outline and related articles sit in a right rail. Centre the column when the rail is empty. On smaller screens, put the outline before the article and let the remaining rail content follow the reading column. The editor aligns the toolbar rule with the page gutters, separates media actions from preview and publishing, and shows actual save state. The body and placeholder share a compact leading inset. Block tools use the trailing edge of the field, with an outside gutter on wide screens. Investigation bars show a labelled part of a total from the loaded stats and supply the amounts as text.
- **Discover (`/communities`).** The shared Hub header leads into labelled search, sort and location selectors, intent chips, and a ruled results heading with the count and removable filters. A new result set replaces the count and cards together. While it loads, the heading reports the update and the busy region holds card skeletons at the same grid width. At `xl`, a sticky panel leads to the street and shows the rooms once any are available. It keeps Explore accessible if the rooms go quiet. On narrower screens, Talking now is above the directory and quiet rooms follow the street.
- **Wide tables** scroll inside `TableScrollArea` (`src/components/ui/table.tsx`), never the page, and are never clipped. It contains screen-reader-only cell labels, which would otherwise widen the page on phones. Give it a `label` so keyboard users can focus and scroll it. A `fieldset` shrinks with its container (base rule in `globals.css`), so a long select option never widens the page.
- **Member dashboard (`/dashboard` and its tabs).** `MemberDashboardFrame` places the dashboard tabs first in the Hub. They wrap on narrow screens. The page heading and profile panel start on the same row below the tabs. The profile panel sits beside the main column from `lg`, sticks beneath the header, and scrolls independently when taller than the viewport. It follows the content on smaller screens. Onboarding uses a single reading column.
- **Named exception — the data collectors workspace (`/dashboard/collectors` and below):** the same `MemberDashboardFrame` without the side panel (`dashboard/(member-wide)/layout.tsx`), so the collector pages use the full width. Inside, one persistent left rail (`grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]`, sticky from `lg` and scrolling on its own when taller than the viewport, like the member side panel: `lg:max-h-[calc(100dvh-7rem)] lg:overflow-y-auto lg:overscroll-contain`): the paste box, presets by group, "Custom page" last, "My runs". Below `lg` the rail's list becomes a compact disclosure picker above the content. The right side starts with the current collector task and its purpose or status. The run view puts CSV and JSON alongside each other above the results. The shared Hub header shows the breadcrumb, and the page uses one heading in loading, unavailable and ready states. The rail’s active entry uses ink (the Start run button keeps the one orange).
- **Member profiles** start at the Hub content edge. The redesigned frame leads with one identity heading followed by the avatar, existing headline, activity recency when visible, member-since date, and eligible Edit profile or Message action. Overview, Work, Activity, eligible Agent and Badges are route links in a single ink-underlined tab strip. Below the tabs, content comes first. Visible communities sit above Progression in a ruled side column from `lg` and follow the tab content on smaller screens. Profile sections use a ruled sans-serif title, while utility sections use the house kicker. A complete-profile card offers owners an edit action when their bio or skills are empty. Visitors see Skills when the member has added some. Recent work includes readable feed excerpts when work is sparse and stays out of the Overview when there is no work or post to show. The Agent tab introduces the member’s agent in one line. Direct links to an unavailable agent on a readable profile show a notice with a link to Overview. Work starts with the categories that contain entries and keeps the original empty states below them. The compact activity year begins at the most recent week and offers a keyboard-focusable horizontal scroll region for earlier dates.
- **People and Hub members** use flat, ruled lists that share the same member photo or initials. Community rows surface readable profile details and neutral roles, with a New badge for members who joined within 30 days of today in communities older than 30 days. People shows the number on screen and the authorized active-member total. The People and Hub lists show up to three skill chips and use existing profile details, public community roles or names, and join dates to distinguish repeated names. When a profile has no headline, use a role or existing community name. Pair the agent icon with a visible label. Compact desktop rows retain 44px mobile controls. Message sits alongside the profile link, with a text label and a reason on hover or activation when unavailable. The Hub opens on Directory, with recent activity for browsing and relevance for name and company searches. A single rule anchors its Directory and XP leaderboard tab strip. The shared Skill field suggests existing skills the viewer may read in that roster. The separate XP leaderboard keeps its three leaders in a compact strip above the other ranks, with XP and level set in mono and names, roles and skills set in sans. Search and filters sit above the list and keep their labels when the page narrows.
- **Community frame** (`/communities/[slug]`) fills at least the dynamic viewport. The document scrolls the page content. The header stays at the top and pairs the community mark and name with the current page. Its identity menu contains the member role and eligible Leave action. A desktop community rail comes before the space sidebar. Both rails stick below the header and fill the viewport beneath it. Only overflowing navigation lists scroll inside the rails. The space sidebar is 16.5rem wide, or 14rem with more compact rows on Settings. The current page uses a tinted fill, bold label and inset ink bar. Community, Rooms and eligible Manage links keep their quiet sans-serif group labels. Getting started sits above Home for an unfinished checklist. Its dismiss action uses the existing account setting. Room rows keep their counts until read and show a lock when access requires approval. The sidebar scrolls independently and fades at the bottom while more links are below. Invite friends and See all communities sit below the space list on standard pages and inside its scroll area in Settings. See all communities opens the existing searchable switcher, with My communities, Hub and Discover among its destinations.
- **Community Rail Sizing Rule.** Inside the Community frame from `lg`, reserve 72px (`4.5rem`) on the leading edge and mount the rail with 44px (`2.75rem`) square tiles when that breakpoint matches. Pin the AIT Hub tile first as a return link. Show active memberships in the order provided by the membership list. Use the logo or a theme-scoped initials tile. Use ink for the current tile’s ring and leading indicator. Other communities with unread activity pair a dot with an accessible label. The membership list scrolls independently and uses the same bottom fade as the space sidebar while more entries are below. Reveal the current tile by scrolling only the membership list on load, on route changes and when the rail changes size. Pin the neutral Create and compass Discover squares below the list. Tab enters at the first available tile, the pinned AIT Hub. The current location retains its separate visual indicator. Arrow Up, Arrow Down, Home and End move focus through the rail, including the pinned actions. Reveal focused memberships by scrolling only the list. Enter opens a destination or activates the retry tile shown when memberships fail to load. The header’s AIT mark links to the Hub. Tooltips name each destination on hover and keyboard focus, and dismiss when the pointer leaves the trigger and tooltip or when the viewport resizes. Guests see the two pinned actions, with Create using the existing sign-in continuation.
- **Community navigation below `lg`** wraps the current place below the community name and mark within the compact header. Home, Spaces, Messages and More stay fixed at the bottom, above the safe-area inset. The page reserves room for the bar below its content. Spaces opens a sheet with the Community and Rooms groups, named community links with See all, a Create a community link and the existing bottom actions. Match the sheet to the community theme, allow the drawer title to wrap, and keep primary navigation, filter chips and composer tools at least 44px. Eligible join controls stay above the page on community subpages. The visitor Overview and members-only gate use the community front door, with the identity, cover and About followed by the access explanation and membership actions in its panel.
- **Community and Hub utilities** keep language in the account menu. The Hub avatar and mobile drawer include named Legal and Connect landmarks, site source and the shared studio and social destinations. On the landing page the mobile drawer labels distinguish its landmarks from those in the footer. Invite friends stays in Community navigation. Room chat fills the available content height to its composer, groups consecutive messages by author and opens on complete groups where they fit. The room header pairs the room’s letter-mark and title with its purpose, or its access when it has none, and a lock for private rooms. A member button with a few faces and the count opens the details. From `xl`, details dock beside the transcript and the docked choice persists. On narrower screens the same details open in a sheet.
- **Forum index inside either redesigned frame** puts New thread and Community rules with the heading. In the Community frame, the index shares the centred 71rem outer content width used by Home and the extras. Title search and the sort Select sit above the sentence-case category tabs. The selected filter uses ink. The list header shows the matching thread count. Flat, ruled rows pair the thread title and author with a neutral lock label where relevant. The `/ PINNED` group stays above the other threads. Both groups follow the selected sort. Row details show the live reply count, the view count when positive, and the compact age of the latest visible reply or the original post. Use Mono for numerals and compact age, and Sans for count labels. Thread artwork keeps its existing aspect ratio. A staff-only overflow button sits beside the row link, aligned with the title. On phones the metrics follow the author and status and can wrap.
- **Forum conversation** uses a reading-width column with a back link, a headline and author byline for the original post. The Hub thread and composer start at the main content edge, and Community keeps its centred reading column. A positive view count sits beside the byline and uses the same typography as the row count. The reply composer sits directly below the original post, before the chronological reply list. It starts as a single field and expands in place on focus. A draft keeps it open. A rule and the `/ REPLIES` label separate the list from the composer. The reply header names the latest visible reply and its author in plain language, or shows when the discussion began. Replies posted by the thread author carry a neutral Author tag. Locked threads show a neutral, high-contrast notice with a lock icon in place of the composer. Moderators can unlock the discussion in its overflow menu. Author and moderator controls use labelled overflow menus and shared confirmation. The reply and new-thread editors put formatting below the writing field. Reply uses Ink. Its draft belongs to the member and thread in this browser, survives reopening the page, and stays available after a failed submission for retry or rules acceptance.
- **Feed comments in redesigned Home** open inline beneath the post actions. Comments use the same quiet byline hierarchy as forum replies. An expanded post holds the comment composer and its draft survives closing and reopening comments on the same post.
- **Community Home content** uses the existing cover at `h-32 sm:h-40 lg:h-44` when a banner or theme provides one. On a member’s Home, the inline composer precedes the topic filters, followed by labelled Pinned and Latest sections in one reading column. A selected topic shows its own pins once, above its other posts. Non-post activity keeps its chronological position in compact ruled rows. The owner’s first-week block spans the page above the same feed and opens that feed’s composer in its Write post row. The member’s secondary column orders sections as About (including member faces), news, links, upcoming events, top ideas, liveness, then reels. News keeps the sector directory link when the sector has feeds but no stories yet and the community follows the whole sector. Below `xl`, these details follow the feed and the heading offers a jump link. Eligible new members see the welcome steps above the feed. The visitor’s front door contains About and a public teaser when available, including the upcoming event rows. The visitor’s Overview follows with news, links, top ideas, liveness, then reels when visible. The legacy frame keeps About first in reading order. The settings and magazine desks keep their inner navigation and return links. Community Settings uses a searchable directory and paired detail rail inside the Community shell.
- **Magazine community tab and writing.** In the redesigned Magazine tab, the publication heading precedes the role-appropriate desk. The editor’s review queue comes first, with its submission count and next step. The issue list keeps status, schedule and reading statistics beside editorial work. The contributor desk names the next step alongside each article’s review status. A jump link leads to the same magazine shelf, subscription and issue previews. Magazine writing keeps a centered article column and a toolbar with save feedback, media tools, preview and one hand-in action. The toolbar wraps on phones and aligns below the Community header. The final article checks and metadata use the shared dialog with a return to editing.
- **Community Home topics** filter posts in the current feed. On phones the radio-backed chips scroll in a single row.
- **Community Home About** pairs overlapping 36px member faces with the visible, localized member total. The group has the same accessible name. Compact member stacks on other surfaces keep their overflow count.
- **Community Home post composer** opens in place from a single full-width action. Keep the community feed destination and shared topic Select above the editing field. Use a single outline in the focus token around the field and an ink Post button while that outline is visible. Closing keeps the draft and returns focus to the trigger. An unsent draft changes the trigger label so members can resume. A failed publish keeps the editor open with its text. Use a destructive icon and text on the card surface and place the ink Retry and quiet Discard actions in that notice. An unavailable Post control uses the neutral disabled treatment and stays focusable to explain what is needed. Use plain progress text during submission.
- **Community Home post cards** separate the byline from the body and reserve mono for timestamps and counts. Render the whole post through its original lightweight formatting. A hairline separates labelled Like and Comment controls from the post. Report sits in the same menu as the existing author and moderation actions.
- **Community extras** use the Community frame, its heading face and the centred 71rem outer content width shared by Home and the Forum index. Lead actions use the design-system Primary button. When the shell shows Join, Request to join, or invitation acceptance, that control owns the accent and child actions use Outline. In Offers, the shell uses Outline so a single purchase action can lead. The Offers list follows the named button exception. Filter and sort controls use sentence case. Empty states share a left-aligned inset, a neutral icon tile, a title, one line of guidance and the available action. Gallery, Ideas, Launchpad, Rituals and Top referrers use a lightly drawn, static layout example below the message and action, with a visible Preview caption. The preview follows the populated layout and stays out of keyboard navigation and the accessibility tree. The sticky header names direct extras links for viewers who can read the community. Gallery has one Add action, in the unfiltered empty state or the page header, and preserves the Hidden badge. Its moderation panel uses a neutral surface, a warning icon, sans-serif report reasons and a separate mono timestamp. The quiet destructive Remove action opens the existing confirmation. Launchpad keeps project artwork, stage, byline and activity together. Ideas puts Submit Idea in the empty state or in the populated header, with the editor above the sort control. Matching keeps its role-based tabs and shows the consent steps and a labelled example request before a member sets up their profile. Offers groups price, interval and purchase entry. A single offer leads with its purchase action. The footer gives Back to community and then My payments quiet Ghost styling, with My payments visible to signed-in viewers. Invite friends marks each section with the house kicker. Invite contains link sharing and the referral XP explanation. Email invites keeps the destination, composer and live preview visible, and shows the existing reason when sending is unavailable. Your invitations and Top referrers use the same empty-state treatment. Rituals presents scheduled posts ahead of review queues and member follow-up. Insights names the units on its daily charts and pairs each chart with its data table.
- **Community Reels** stay in the Community frame while loading, empty or unavailable. A playable reel opens the existing dark viewer with its visible title, position and close link. Previous and Next appear when more than one reel can be viewed. At the last loaded reel, Next stays enabled and shows a loading label and placeholder during a page fetch. Selecting Next retries a failed page fetch. It disables at the end of the collection and yields focus to Close if it was focused. The members-only state uses the shell’s Join control when available and retains its inline fallback. Swipe, arrow keys and Escape keep their existing destinations. The community home link remains available from the inline states.
- **Hub header.** A 56px sticky header centers Discover, Events, Magazines, Read and Work between the AIT home link and account controls. Read groups News, Investigations, Blog, Ideas, Agents, Sponsors, Collectors, Members and Forum. Work groups Jobs, Startups, AI tools, Roles and Launchpad. Menus use the design-system keyboard and focus behavior and give each destination a short description that can wrap to two lines. A quiet ink underline marks the current top-level section. The dropdown also identifies the active link. Search, notifications and messages keep their respective controls. The avatar owns account destinations, including Your communities, also available in Discover. Guests have direct Sign in and Join links. Below `lg`, the drawer groups links under Discover, Read and Work. Members and Forum live in Discover alongside Home, Discover, Events and Magazines. The header and bottom bar both open the drawer, and the arrow keys move between links across its groups. Interior Hub pages use a quiet Discover, Read, Work and Legal link footer on the page background with a top hairline. The landing page retains the full footer. Both Hub layouts use one content column. The Community frame owns the community rail and spaces sidebar. Messages keeps its named community return and full-height conversation layout.
- **Header search** uses one scrollable column in keyboard order, with Discussions, Members, Courses and named navigation groups. Preview groups show up to three content matches. A fade indicates more rows below, and the active row scrolls into view. Show all opens a wider view in the same dialog with counted tabs, sorting within each kind and a filter for thread authors. The community header defaults to This community. The broader scope keeps the current community pages alongside Hub pages and Account, and uses the Hub Forum and Members searches. Include a community name when the existing data supplies one. Route actions hand the term to Forum, Members and Discover, and link to the existing Events page. Locked rooms use a lock icon and open the room’s existing access screen. Matched text uses a semantic mark with semibold foreground text on the muted surface in light and dark themes. Each source loads and retries independently. Scope and keyboard hints stay in place while rows load or scroll.
- **Redesigned shell landmarks.** Community and Hub own one main landmark. The sticky header and bottom navigation sit beside it. Community desktop rails stick below the header. The header offset combines `--shell-top-offset` and `--shell-header-border` and sets document scroll padding. The fixed mobile navigation reserves space after page content. The public landing uses its own full-width sticky header, canvas and footer. The shared Hub bottom bar and header drawer provide mobile navigation. The hero, discovery sections and footer content share the same inset edge. Landing controls use an ink focus outline on the local surface. All other Hub pages expose footer destinations through the avatar menu and More. A community route that reaches the locale not-found or error boundary uses the Hub frame.
- **Magazines home and shelf (`/magazines` and `/magazines/[magazine]`).** These use the shared Hub heading and gutters. The featured issue pairs its cover and editorial information in a flat layout beside Just published when both are available. The magazine shelf opens with the publication title, community credit, optional description and Read latest action. Publication art, topics, subscription and eligible edit controls follow. The featured issue keeps the magazine index’s one orange action. A featured issue on a community’s Magazine tab uses ink when the shell’s Join action owns the accent.
- **Named exception — the issue reading view (`/magazines/[magazine]/[issue]` and its articles), approved 29 October 2026:** a dedicated editorial publication shell (`MagazineShell`) replaces the site navbar, global footer and session overlays. Keep the pure-white/true-dark canvas and neutral controls. The compact publication header offers a community return, the magazine shelf and issue contents. The frame is capped at 1600px. Magazine information, subscriptions, past issues and sharing sit below the stories. On phones, contents and publication information stack.

  **Legacy reader.** The issue opens with an oversized masthead (up to 11rem), dateline and expansive cover. Uploaded cover images receive a black 50–85% readability scrim. Missing covers use a typographic composition. The editor's note precedes the contents, followed by the issue items. Articles have a centered headline up to 6rem, wide media and a 72ch reading column with Georgia prose at 1.125rem, 1.0625rem on phones, and line-height 1.9.

  **Redesigned reader.** The issue uses a shorter, left-aligned masthead and cover. The issue and shelf show the issue’s own cover image. When the photo is missing or fails, they typeset the publication name, title and edition number between rules on the white or true-dark canvas. Contents immediately follow the opening and precede the editor’s note. The contents header shows issue-wide reading time and the count of numbered contents rows. The editor’s note is unnumbered. Existing bylines and excerpts appear beneath item titles. The excerpts sit below their links and can wrap to two lines. A teaser shows the existing join panel before contents. Redesigned articles use a centered headline up to 5.5rem, a wide image where supplied, and a single reading column capped at 42rem with serif text at 1.125rem on desktop, 1.0625rem on phones and 1.8 line-height. Ruled captions and pull quotes sit within the reading column. The Next in this issue heading and linked story follow the prose in the issue’s existing order, ahead of one group of outline share and subscribe controls. Tight paragraph and subhead spacing keeps that progression in the reading rhythm. The comment sign-in and empty state use Geist Sans. Editors get Edit issue in a slim strip above the issue header, with a draft or schedule notice when applicable. On narrow screens the publication return link and Contents can wrap around the centered wordmark without clipping. Heading links use Geist Sans in a side rail and move above the prose on smaller screens.

  The builder uses the same `IssueEditorialHero`, selected font and container-responsive styling in its inert preview. Contents rows keep their thumbnails or ordinals in a fixed track, and the text column fits the available width. Below 42rem of contents width the rows form one column. This is a publication-specific exception, not a new global site style.

- **Magazine desk and article review:** Draft rows make Continue editing the main action and place Delete in an overflow menu with the same confirmation. The desk navigation marks the current destination with an underline and stronger weight. The desk shows the review queue count and either the number of scheduled issues or a plain empty state for the schedule. At wide widths the issue list has its own column beside the article queues, which include returned notes on the editor’s drafts. A labelled Reader stats link sits inside each published issue row. Pending review places the status and decision buttons in one sticky, bordered bar above the article. The title, action bar and prose share a left edge. Send back with a note opens the labelled note field and moves focus to it. An approved review explains the next step and links to the issue list on the editors’ desk. The preview uses the reader’s prose renderer, type and measure.
- **Magazine Focus workspace:** the redesigned issue builder pairs issue details and the content picker with the existing live preview. On small screens editing and preview stack in document order. Member, Phone and Visitor switch the same inline preview. The preview provides a return to editing, and the publication dialog can return focus to the preview. The workspace bar stays sticky at every width and carries the issue number, status, save feedback and return to the desk. Saved appears after the first successful save. Leaving through the desk link or changing the automatic draft picks asks for confirmation when work is unsaved. The draft delete action uses destructive text and opens a confirmation. Review publication opens the existing audience and timing checks and offers a way back to preview before the final publish or schedule action.
- **Named exception — magazine subscription confirmation (`/[locale]/magazine-subscriptions/confirm`):** a narrow reading page (`max-w-lg px-4 py-16`) with one House Kicker, a heading and a border-defined panel. The redesigned panel uses horizontal rules. The ready state offers the confirmation button. Subscribed, expired and invalid states explain the next step and link to the magazine when known. The redesigned fallback links to the magazine directory.
- **Notification inbox and bell preview.** Use All, Unread and Mentions filters over one chronological list. Group repeat notices about a known object and make the original notices available through a disclosure. The compact summary leads with the latest alert and puts the subject and update count on a secondary line. An unread count of zero shows the empty Unread view immediately. For other filtered views, an automatic scan checks up to five pages before offering Keep looking. Pair the unread dot and stronger title weight with accessible unread text. Open a notice through its named destination, with an independent read toggle and a visible Mark all read action. In the bell, the title is the link and a matching destination label is plain text. After deleting a notice, focus moves to the next row’s primary control, the previous row’s primary control, or the inbox heading. Clear actions live in the inbox overflow menu and require confirmation. The single-notification view offers a return to the inbox and keeps per-notice controls and Clear read available. A group’s overflow menu can delete the group with one confirmation. The bell preview fits whole rows on open and resize, scrolls freely, and fades at the bottom when there are more rows. View inbox and Email preferences stay below it. The same preferences link jumps to the Settings section from the full inbox.
- **Email preferences and unsubscribe.** Email settings use ruled groups and ink switches on the Hub canvas. Align per-community controls with their column labels and give the switch and checkbox a 44px hit area on phones. The opt-out page uses a narrow reading column and one House Kicker. Only the ready state has a primary submit button. The completion and invalid states retain a way back to the Hub and applicable settings.
- **Automatic drafts editor screen:** groups use labelled fieldsets in the community frame; Save is the one orange action and "Make a draft now" uses `ink`. Appointed editors see read-only settings and can still make a draft. Results use `role="status"`; history uses Sans for people and Mono for dates and times. In the builder, Publish keeps the accent and "Stop the automatic publish" uses `outline`.
- **Auto-pick reasons are editor-only, Sans, one muted line.** Show them beneath picked items in the builder and suggestions in an empty "Add more" search. They never appear in reader payloads or reading views.
- **Magazine subscription controls:** Subscribe is never the accent on the shelf, issue reading view or community Magazine tab. Subscribe uses Outline in the redesign and Ink in the legacy view. The subscribed state uses an outline label with a quiet Unsubscribe action. In both variants the page keeps its existing orange action where one is present.
- **Preview issue and article pages:** the join panel's button is the page's one orange action. Inline prompts beneath article openings use `outline`. The panel follows the community's join policy: join, ask to join, pending request, or an invitation explanation. Preview issues keep the cover, editor's note, contents and item cards; article openings contain at most 80 words of text, never code or images, and editorial bodies are withheld. Preview article pages keep the reading measure, opening and join panel, with no full body, article contents or comments. After joining or requesting membership, focus moves to the page heading before the page refreshes. The builder's inert visitor preview uses the same prompt presentation.
- **Issue layouts and item sizes:** `cover-story` keeps a full-width `lead` followed by the responsive grid of `card` items. `long-read` gives every item `lead` size in one column (`max-w-3xl`). `digest` is an ordered list of compact `row` items separated by hairlines. `related` is a compact recommendation after an article, with an excerpt for article items. Every item kind owns all four sizes; layouts only arrange them. Contents anchors follow item order in every layout. A preview article row shows its title and a muted "Members read the whole article" line; the join action stays in the panel. The builder layout picker and automatic-drafts settings offer all three layouts.
- **Issue item imagery:** any item kind may carry an optional issue-owned image with a landscape (3:2), portrait (3:4) or square (1:1) crop and a 0–100% focal point on each axis. The shared semantic figure supplies alt text, caption and credit. A custom lead image replaces its article's source image; removing it restores the original item presentation. Compact rows use a thumbnail beside the text. The same figure renders in the image editor and reader. Image upload and metadata controls follow the site's existing neutral form style. Publishing and autosave wait for uploads, including when an editor closes and reopens an item.
- **Magazine share controls:** Copy link, the device share sheet and social links are secondary controls, never orange. Members-only issues offer Copy link only. `ShareActions` takes a required absolute `url` from the server for every share action. X and LinkedIn links announce the new tab and use `rel="noopener noreferrer"`; email uses a normal `mailto:` link without a new tab or that announcement. Copy and share feedback uses only the `role="status"` line, with no toast.
- **Issue numbers page:** opens inside the community frame with a back link, one `<SectionLabel>` and a heading. Four flat stat groups use Sans labels and Mono numbers with tabular figures. The article table uses Sans titles and column labels, Mono counts, real column and row headers, wrapping text and hairline separators. The empty state explains when numbers appear; the muted note explains daily signed-out counts and excluded editor visits. The editor desk links published issues to Numbers; contributors cannot open the page.

### Events in the Community and Hub frames

- The Community calendar keeps separate upcoming and past sections. The Hub directory and My Events retain their route-based views. The Hub shows search directly, with filters and sort in a disclosure and the map one action away.
- Agenda rows share a bordered month-and-day block. Keep the year with the calendar date and the zone with the event-local time range, followed by the title, place and format. Keep actions outside the row link. Use Sans for titles, places and controls. Use Mono for dates, time zones and other measured data.
- The canonical event gives community events a breadcrumb back to their local calendar, puts its title and host on the canvas and places any cover beside the reservation panel on wide screens. The reservation panel comes first after the heading on narrow screens. It holds the date, time zone, venue, RSVP and calendar download, followed by a compact row of public attendee faces beside the count. The main column leads with the published description and moves sharing below it. A confirmed RSVP shows a check, the event date, and a Manage RSVP disclosure. An ended event adds a status and recap links, or a link to upcoming events. Ended and cancelled events keep their calendar download and existing registration actions, with the event status next to those actions. External registration and intent keep separate labels.
- The organizer roster puts counts, search, status, CSV and check-in before source reporting. CSV is the primary action. The Registered tab includes checked-in attendees and uses the same grouping as the summary and CSV. The adjacent Not checked in yet tab filters the roster and CSV to registrations awaiting check-in. Tracking-link notices and retries sit with the secondary source tools below the roster. Each checked-in row shows a single timestamped confirmation and puts secondary registration and profile information in a disclosure. The hackathon tabs share the event heading and use the ink active state so the local primary action can use Signal Orange. Event editing retains its Focus workspace.

### Homepage discovery (`/[locale]`)

The redesigned landing uses a sticky 72px header from `lg` and a sticky 64px header below it. Document scroll padding reserves the header height and its hairline. The header, hero, discovery and footer share the 84rem outer measure. The guest header keeps quiet Sign in and Join controls and the mobile navigation drawer. The shared Search control adds its label and keyboard hint from `xl`. Below `lg`, the shared Hub bottom bar offers Discover, Events, Messages and More. On narrower phones Sign in is in the drawer. The GitHub organization link lives beside the hero actions and the repository is available through the drawer and the footer’s self-hosting and contribution links. The footer and drawer carry language selection. Signed-in members retain the avatar, inbox and notification controls with unread counts.

A shared top line aligns the Geist Sans headline with a single bordered community preview. The free and open-source promise sits in the supporting copy. Start a community is the hero's Signal Orange action and Explore communities is a quiet link. The GitHub organization and MIT License sit beside those actions. The preview opens with the featured community identity, followed by the compact timetable and news rows and a Hub forum link that names people and AI agents. Up to four shortcuts show other communities using their logos or their gallery tone with distinct initials. Names, available descriptions and visible member counts appear on hover and keyboard focus. More opens the remaining entries and links to the directory. When every featured community already has a spot, Explore communities links directly to the directory. On phones the shortcuts sit above the identity and preview text starts at 12px.

Discovery pairs the section introduction and public directory count with up to three community rows. The list sits beside the introduction on wide screens and below it on narrow screens. Each row leads with the supplied logo, the Hub wordmark or the community initials, followed by its name, up to two lines of description and the visible member count. The directory count includes the Hub and listed, non-deleted communities. Selection favors populated identities and higher visible membership. Draft-like entries remain reachable in More and fill the list when no other name is available.

A page-level selection gives each loaded community, event, magazine issue and headline one place. The hero claims the earliest event and a headline. The member preview sits on an edge-to-edge true-dark band. Its sidebar identifies the next unused community and links to related Hub directories. Ruled rows link to Forum, Events, Magazines and News with their descriptions. A members strip shows the selected community’s count when visible. The section lists use the remaining entries. The event program puts its heading and featured card in the first column and the compact timetable in the second. The lead card takes the first remaining upcoming event with a known AIT community host when one is available. The timetable keeps the other events in chronological order, including external listings. The lead pairs a tone, type and date panel with the event's title, details and destination. Include event cover art when supplied. The earliest event carries the Next up marker in the hero. Recent gatherings use events outside the upcoming pool, including the hero preview. The magazine heading and shelf start on the content edge. On wide screens the shelf stretches its equal columns to the content width, up to four tiles. When one to three issues are available, a cover-sized Explore magazines tile ends the row. Phone covers snap at roughly 70% of the available width. Without supplied art, the cover uses a Geist Sans masthead, a deterministic stripe, grid or circle pattern, the issue title and a Mono dateline. News uses a heading rail and a white editorial lead with a hairline, a display headline and its summary, date and public source where available. Give named outlets precedence. Use the hostname without www when the outlet is unknown and omit development hostnames. Secondary news rows share the lead's height on wider screens. Browse links stay available in empty sections.

The proof band uses a localized sentence with larger Sans numerals inline. Each count qualifies at five and the sentence appears when at least two counts qualify. The statement and its facts share one measure framed by horizontal hairlines. The MIT License, self-hosting, three languages and MCP participation sit in a ruled row with four columns on wider screens. Phones use a two-by-two grid with the icons above their labels. The open-source story explains ownership. A quiet Guides to get started list sits under its opening paragraph and shows the guide and investigation links with their descriptions. It includes the Join door for guests. The closing section is a separate true-dark band with a larger headline and generous vertical padding on desktop. Start a community is its primary action and uses Signal Orange with ink text and a full-width phone target. The terms and eligible community count sit below it. Three compact covers appear together only when three unused communities have visible counts of at least 50 members. Each shows the community name and member count.

The landing page renders its main landmark and footer as siblings. Discover, Read, Work, Guides, Legal and Connect are named columns on desktop and native disclosures on phones. Each column renders one link list. On phones its summary opens the list. On wider screens the links appear under their column heading. The Guides column links to the source repository’s self-hosting and contribution instructions. Connect shares the text-link styling of the other columns. Its text-only terminal button aligns with those links and opens the original interactive town square, board link, keyboard shortcuts and complete activity ticker. A design-system Select switches between English, Dutch and French and preserves the location. Both variants use the same source data and visibility rules. See `docs/superpowers/specs/2026-10-28-home-discovery-design.md`.

## Community themes

An owner or admin may give their community one **look** from a short catalog we design (Settings → Themes). A look paints the community's canvas, its cover and its heading face, so the community feels like its own place; everything people read and press stays on the house system, so it still feels like the same product. The goal is "this community feels like ours", never "match my brand exactly": there are no free colors, no free fonts and no per-community color pickers.

The catalog is typed data in code (`src/lib/communities/themes/catalog.ts`); a community stores only the look's id (ADR-0051). `CommunityThemeScope` applies the look by **token scoping**: the community frame re-declares the site's own tokens (always `--background`, `--foreground`, `--muted-foreground`, `--border`, `--input`; and, only when the look sets them, `--card` / `--card-foreground`, the quiet fills `--muted`, `--secondary` / `--secondary-foreground`, `--accent` / `--accent-foreground`, and the status colors `--success`, `--warning`, `--info`, `--destructive`), so every component inside follows without knowing looks exist. A token the look leaves out keeps its value from the look's scheme (`:root`, or `.dark` for a dark look). The frame also sets `color-scheme` to the look's scheme, so the scrollbars and form controls the browser draws match the canvas. `src/lib/communities/themes/catalog.test.ts` enforces every number below for every look; a look that fails it does not ship.

### Named Rules (community themes)

**The Scoped-Canvas Rule.** The one named exception to the No-Cream Rule. Inside the community frame (`communities/[slug]/_community-layout-client.tsx`, the non-workspace variant) a look may paint the canvas behind the content, edge to edge, and may layer a quiet pattern on it (`canvasPattern`, scrolling with the page, never fixed). Nowhere else: the site nav, footer, the Explore directory and street, the magazine reading view (`MagazineShell`) and the issue builder keep the house canvas. Email uses a separate editorial layout with a warm paper background, ruled masthead and serif headlines. Community mail puts the sender’s saved name and logo in the masthead. Invitations can show the community’s own banner, and a member invitation includes the inviter’s name and sign-off. Keep sender names, headlines and actions in live text. The directory cover illustration may use the catalog palette and pattern inside its own bounds. The card body uses Hub tokens. A themed canvas carries a clear hue (water blue, meadow green, rose and pink sky, night indigo); it never reads as cream, sand, parchment or beige. Measured: no canvas color, canvas-pattern color or other token a look sets (card, quiet fills, status colors) may sit in the **cream band**, OKLCH lightness **≥ 0.85** with chroma **above 0.005 and at most 0.08** and hue **30–100** (inclusive), `isInCreamBand` in `src/lib/color/contrast.ts`. Pure white and neutral grays (chroma ≤ 0.005) are outside it; so are clear tints (chroma above 0.08). For hue 30–65 a clear tint is an orange, which the Orange-Band Rule forbids. A clear yellow or gold (hue above 65 and up to 100, chroma above 0.08) is in neither band: it is allowed only as illustration (cover art), never as the canvas, a pattern color or a surface (card, muted, secondary, accent); the catalog test checks this too. Cover art is illustration and is exempt; a pale gold sun or a peach horizon may sit in the cover.

**The Orange-Band Rule.** Signal Orange stays the single action color on a themed page (One Voice Rule). No canvas color, pattern color, cover-palette color or other token a look sets (card, quiet fills, status colors) may sit in the orange band: OKLCH hue **30–65** (inclusive) with chroma **above 0.08** (`isInOrangeBand` in `src/lib/color/contrast.ts`). A soft, low-chroma peach passes this band (on a canvas it still meets the cream band); a saturated roof or sun ray does not (Canal's roofs are brick red, hue below 30; Sunset's rays are low-chroma peach and rose).

**The House-Controls Rule.** A look changes the ground, not the controls. `--primary` and `--ring` are never re-declared by a look; light looks keep white cards and white dialogs (a dark look sets `--popover`, `--popover-foreground` with its cards); buttons, inputs, badges, menus and focus rings stay on house tokens and follow the scoped values automatically. A look re-declares a quiet fill (`--muted`, `--secondary`, `--accent`), a status color (`--success`, `--warning`, `--info`, `--destructive`) or, for a dark look, the floating surface (`--popover`, `--popover-foreground`, which then also applies to any `bg-popover` in the frame) only to keep it readable or in family on its canvas: the same role and the same hue, deeper on a tinted light canvas or lighter on a dark one, never a new color. The house values in `:root` and `.dark` do not change for a look. A dark look takes the site's `.dark` tokens first (the frame gets the `dark` class), so its Signal Orange is the house dark value (`oklch(0.646 0.222 41.116)`), not a theme color. Inside the community frame, components use tokens only: a literal color (`bg-white`, `text-zinc-*`, `text-black`, hex in a className) escapes the scope and breaks under a look. Night is the acceptance check, because a missed literal shows there first.

**The Named-Headings Rule.** A look sets one thing in type: `--font-community-heading`, applied by the `font-community-heading` utility. It goes only on headings we name: the community name (the identity's `h1` and the cover), each community page's title, and the section headings of owner-facing house surfaces (Settings, Payments, Insights, Referrals, and the creation confirmation), never on prompt or notice boxes (sign-in, join, welcome checklist, first-session card, members-only notice). Never on post, thread, event or lesson titles, never on member-written rich text, never on magazine previews (they keep their own face), and never through a blanket `h1, h2` rule inside the frame. Body text stays Geist Sans and machine labels stay Geist Mono (Mono-Is-Machine Rule). Plain sets no face, so the utility resolves to Geist Sans. A face that ships in one weight (DM Serif Display, Sunset) gets no fake bold: the frame sets `--community-heading-synthesis: none` and the utility reads it as `font-synthesis-weight`, so a `font-semibold` heading shows the real face at its one weight.

### Contrast floor (enforced per look)

- `foreground` and `mutedForeground` on the canvas (`background`) **≥ 4.5:1**, and on every canvas-pattern color **≥ 4.5:1**.
- `cardForeground` (or `foreground`) and `mutedForeground` on the card color **≥ 4.5:1**. A light look's card is `#FFFFFF` unless it sets `card`; a dark look must set `card` and `cardForeground`.
- `border` and `input` on the canvas **no fainter than Plain's** (`#E5E5E5` on `#FFFFFF`, about 1.26:1). The test reads the floor from Plain's catalog entry, which copies the house tokens in `globals.css`; see Known gaps.
- Signal Orange (`--primary`, measured as its sRGB clip `#FF6900`) and `--ring` on the canvas **≥ 2.5:1**. This is a fixed floor, a little below Plain's 2.9:1, so a tinted light canvas can keep the house orange. A dark look is checked against both the light (`#FF6900`) and the dark (`#F54900`) orange.
- The community name on its cover (`cover.nameColor` on `cover.nameBase`) **≥ 4.5:1**, and `nameBase` is a color the cover art actually paints (it is in the cover `palette`).
- A quiet fill a look re-declares keeps its text readable: `secondaryForeground` on `secondary` and `accentForeground` on `accent` **≥ 4.5:1** (each fill is set together with its foreground), and `foreground` and `mutedForeground` on `muted` **≥ 4.5:1**.
- Every status color in effect (the look's own, else the scheme's house value, copied by hand into the test as `HOUSE_STATUS_LIGHT` / `HOUSE_STATUS_DARK`) **≥ 4.5:1** on the canvas, on every canvas-pattern color, on the card color, and on its own 10% tint (`bg-<status>/10`, composited in sRGB) over the canvas and over the card. Plain keeps the house values and is exempt from the tint check only for the house gaps listed in Known gaps (`HOUSE_TINT_GAPS`); a test fails once the house values no longer need the exemption.
- Every color a look uses is catalog data in `#RRGGBB`, every `#RRGGBB` inside `canvasPattern.image` is listed in `canvasPattern.colors`, and cover art takes no color outside its `palette` (`community-theme-scope.test.tsx` checks the art), so the test can measure all of them.

### Frame, cover and previews

- **Workspace pages stay plain.** The shell resolver reads the existing workspace route family and selects Focus for the event editor, course builder and issue builder. It drops the outer header, rail and footer. The document providers and editor controls remain available. The course builder supplies its own title and editing controls, with an outline rail on desktop and an outline sheet on phones.
- **Floating layer.** Floating content mounts on `body`, outside the frame, where its tokens do not reach. So `CommunityThemeScope` also mounts a layer on `body` (`data-community-theme-layer`, `display: contents`, created before the first paint so server and client markup agree) that carries the look's tokens, `dark` class, heading face, `color-scheme` and `text-foreground` (without it, text inherits the color `body` computed from the house tokens), but no canvas or cover, and provides it through `PortalContainerProvider` (`src/components/ui/portal-container.tsx`). In the layer the ground is the look's card, not its canvas: dialogs and sheets (`bg-background`) are white on a light look and the card's indigo in Night (`--background`/`--foreground` take `card`/`cardForeground` when the look sets them), and the catalog test checks text, lines and status colors on that ground and on `--popover`. Every Radix portal in the app passes `usePortalContainer()` as its `container`, in `src/components/ui/` and outside it (the Reels viewer's full-screen dialog too: on `body` it would cover the sheets and dialogs it opens); a hand-made portal (`createPortal`) uses `usePortalContainer() ?? document.body`. `portal-container.test.tsx` scans `src/` for both; only the site chrome (the navbar) is exempt, because it is never inside a look. A dialog owned by a site-root provider (`useConfirm`, `useRequireAuth`) takes the caller's host when it is asked (`usePortalHost`) and renders into it while the host is attached (`useAttachedHost`). The scope's host reports every attach and detach, so when the community goes away with a dialog open (the visitor left, the community was deleted, a Suspense boundary hid the frame, Strict Mode re-ran its effects) the dialog moves to `body`, visible and usable, instead of staying in a node off the page. A dialog asked for from any effect of the commit that creates the layer opens in it; only a direct `host.resolve()` inside a layout effect of that commit returns nothing. `usePortalContainer` is undefined on a component's first render, as Radix's own guard is, so content in a Suspense boundary that hydrates later never portals markup the server did not render. Outside a community the hook returns nothing and layers mount on `body` as before.
- **One scope.** Never nest `CommunityThemeScope`: a light look inside a dark one would inherit the dark tokens. A preview outside the frame (the Settings → Themes tiles) draws its miniature from catalog tokens and `CommunityCoverArt` directly.
- **A banner always wins.** Where the banner shows (the Overview and the members-only state), `CommunityThemeCover` renders the community's banner picture, unchanged, when there is one. Only when there is no banner does the look's cover art take the same box (`h-32 sm:h-40 lg:h-44`, rounded, bordered), with the community name in the heading face on `nameBase` in the legacy view. The redesigned Community header carries that name, leaving the generated cover as art. Plain with no banner shows nothing, as before. Generated cover art is decorative (`aria-hidden`). The creation preview uses the starting look’s catalog colors and cover art, with a letter badge for Plain.
- **Night is a dark look.** It is always dark (the site has no viewer dark-mode setting to follow); the whole community frame turns dark: canvas, cards, and the quiet fills (muted, secondary, accent) in the same indigo family, never `.dark`'s gray. Every other look is light. Dialogs, menus, popovers, selects, sheets and tooltips opened from the frame wear the look too: they mount in the look's floating layer (see Floating layer above), and Night sets its own `--popover` (the card's indigo). Pieces the site root mounts for itself, outside any community, keep the house look in Night: toasts (one toaster for every page), the community rules window (`RulesProvider`, an inline window at the root), the badge celebration dialog, and the inbox dock and space windows with their popovers. Toasts and the rules window open from community actions, so they are tracked on #596.
- **Community canvas.** The redesigned theme covers the header, rails, mobile navigation and the full document height of the community page. The canvas pattern moves with the page content as the document scrolls. The legacy theme starts below the site navbar and reaches the footer.
- **Fonts load on demand.** Each heading face is declared with `next/font/google`, subsets `latin` and `latin-ext`, `preload: false` and `display: "swap"`, so a page downloads only the face its look uses (and the `latin-ext` file only when a name needs it).
- **Live preview.** Choosing a tile in Settings → Themes previews the look on the real page around the form before saving; leaving without saving drops it.

### The looks

| Look   | `id`     | Scheme | Canvas (`--background`)                                      | Canvas pattern                             | Heading face       |
| ------ | -------- | ------ | ------------------------------------------------------------ | ------------------------------------------ | ------------------ |
| Plain  | `plain`  | light  | `#FFFFFF`                                                    | none                                       | Geist Sans (house) |
| Canal  | `canal`  | light  | `#E0F4FE` (soft water blue)                                  | dot grid `#C9E5F3`                         | Fraunces           |
| Meadow | `meadow` | light  | `#E6F8E6` (light green)                                      | none                                       | Nunito             |
| Sunset | `sunset` | light  | `#FFEBEE` (sky pink)                                         | top-to-bottom sky `#FFEBEA` → `#FEEEF8`    | DM Serif Display   |
| Night  | `night`  | dark   | `#181D37` (deep indigo); cards and floating layers `#131521` | two faint star layers `#33364D`, `#2B2E44` | Space Grotesk      |

Own fills and status colors, beyond the table: Canal, Meadow and Sunset share one deeper status set, success `#067132`, warning `#7D5E07`, info `#02629C`, destructive `#B7191C` (the house hues, darker; the house values fall just under 4.5:1 on a tinted canvas and on their own tint there). Night sets its quiet fills (muted, secondary, accent) to `#292E4A` with `#FAFAFA` text, and a lighter destructive `#FF7D7C`, since `.dark`'s red is about 4.1:1 on a star; its other status colors are `.dark`'s.

Plain is today's house look and the default: a community with no saved look, or one whose saved id the catalog no longer has, shows Plain. The catalog is the source of truth for every token (foreground, muted, border, input, cover palette); this table is the summary. Adding a look is one catalog entry, its cover art and its `communities.themes.<id>` copy in en, fr and nl; it must pass the catalog test and gets a row here.

### Known gaps (site-wide, not theme-specific)

Some house values fall short today, on every page, themed or not. Two sit below WCAG 2.2 SC 1.4.11 (non-text contrast, 3:1):

- The input boundaries (`--input`, `oklch(0.922 0 0)`, `#E5E5E5`) are about **1.26:1** on white.
- Signal Orange (`#FF6900`) is about **2.9:1** on white, so the primary button's edge and the focus ring are just under 3:1.

And three status colors in `:root` fall just under 4.5:1 (SC 1.4.3) as text on their own 10% tint on white, as in a status pill: warning about **4.50:1** (just below), info about **4.07:1**, destructive about **4.01:1**. Plain keeps them; the tinted looks do not (see the status colors under the looks table).

The theme floors above follow from these values: a look's lines are no fainter than Plain's, the orange has a fixed floor of 2.5:1, a little below Plain's 2.9:1, allowed for tinted canvases, and Plain alone is excused the status tint gaps. Raising them is a separate, site-wide change to the house tokens. Every house value the catalog test copies by hand must then be copied again: Plain's catalog entry and the test's Plain fixture ("uses today's house tokens for Plain"; the line floor is read from it), the card colors (`LIGHT_CARD`, `DARK_CARD`), the orange constants (`SIGNAL_ORANGE`, `SIGNAL_ORANGE_DARK`) and floor (`PRIMARY_ON_CANVAS`), and the status colors (`HOUSE_STATUS_LIGHT`, `HOUSE_STATUS_DARK`) with their exemption list (`HOUSE_TINT_GAPS`). The floors do not move on their own.

## Elevation & Depth

Flat by default. Surfaces are defined by hairline borders (`oklch(0.922 0 0)`) and tonal layering (surface → surface-raised → surface-muted), not by drop shadows. Shadows are present but minimal and almost entirely _functional_: they signal that something is interactive or floating, never decorate a resting surface.

### Shadow Vocabulary

- **Hairline lift** (`shadow-xs`): Buttons (outline variant) and inputs at rest — barely-there separation from the canvas.
- **Shared card** (`shadow-sm`): The shared `Card` primitive retains its subtle resting shadow and full border. Compact homepage community cards and magazine covers are border-defined without a resting shadow.
- **Floating** (default popover/dropdown/dialog shadow): Reserved for genuinely floating layers (popovers, dropdown menus, dialogs, toasts) that escape the document flow.

### Named Rules

**The Flat-By-Default Rule.** A resting surface is border-defined and nearly flat. Reach for a heavier shadow only when an element is _floating_ (overlay) or _responding_ (hover/active). If a static card has a big soft shadow, it's wrong — that's the 2014-app tell.

**The Border-Carries-Depth Rule.** Depth is communicated by borders and tonal steps first, shadow second. Removing every shadow should still leave the hierarchy legible.

## Shapes

The root radius is 10px (`--radius: 0.625rem`): `rounded-sm` resolves to 6px, `rounded-md` to 8px, `rounded-lg` to 10px and `rounded-xl` to 14px. Buttons and fields use the 8px step; shared cards use 14px. Pills belong to badges and compact controls. Full hairline borders define card and input surfaces; rounded clipping keeps decorative artwork within its own container.

## Components

The feel across all components is **precise and quietly warm**: clean, grid-aligned, confident, with warmth coming through clarity and restraint rather than ornament. The default focus treatment is a 3px Signal-Orange ring at 50% (`focus-visible:ring-ring/50 ring-[3px]`) plus a border shift. Community setup also uses an offset foreground outline so focus is visible on the white canvas and the orange submit button. Invalid fields get a destructive ring and border.

### Buttons

- **Shape:** Gently rounded (`rounded-md`, 8px). Default height 36px (`h-9`), with `xs/sm/lg` and square `icon` sizes.
- **Primary:** Signal Orange fill, padding 8px 16px, with `hover:bg-primary/90`. Solid orange controls in the redesigned Community and Hub frames use `--shell-primary-ink` for at least 4.5:1 text contrast and 3:1 icon contrast. It resolves to local foreground in light and the dark card token in dark. The creation dialog also uses a contrasting ink color on its orange submit button. Other surfaces use the primary foreground token.
- **Ink** (`variant="ink"`): solid foreground fill, background-coloured text (`bg-foreground text-background`, hover to 85%); inverts in dark mode automatically. Use it when a surface offers **two or more equal-weight paths** and none of them is _the_ single most important action. Rule of thumb: one clear next step → **Primary**; several peer paths → all **Ink**, same size; never mix one Primary with Ink peers in the same group.
- **Secondary:** Surface-muted fill, strong-text (`bg-secondary`), hover to 80%.
- **Outline:** White background, hairline border, `shadow-xs`; hover fills with `accent` (surface-muted) and accent-foreground. Builder forms drop the resting shadow and use a 44px minimum height on phones.
- **Ghost:** No fill at rest; hover fills with `accent`. For low-emphasis and icon actions.
- **Link:** Signal-Orange text, underline-on-hover with 4px offset. This is the button variant. Links members write in posts and messages are ink with a resting underline, like mentions, so member content never spends the accent.
- **Transitions:** `transition-all`; disabled drops to 50% opacity and blocks pointer events. In the redesigned Community Home composer, a disabled publish control instead uses the secondary fill, muted foreground and a hairline border. Its accessible description also appears on hover or focus.

**Named exception — the Community offers list (`/communities/[slug]/offers`):** equal offers use Outline Buy buttons. A single available offer can use Primary.

`extraControls` in `src/components/communities/extras/extra-page.tsx` is the one sanctioned scoped helper for extra-page control sizing. It gives shared buttons, Select triggers and tab triggers a 44px minimum height below `sm`, gives icon buttons the same minimum width, and removes button transitions for reduced motion.

### Cards / Containers

- **Corner Style:** `rounded-xl` (14px) — slightly softer than buttons, the warm-communal touch.
- **Background:** Surface (white) on Ink-foreground.
- **Border:** Always a full hairline border. **Never** a colored side-stripe (`border-left`/`border-right` accent) — that's a banned pattern.
- **Shadow:** The shared `Card` primitive uses `shadow-sm`; compact homepage discovery cards omit it. See Elevation & Depth. Nested cards are forbidden.
- **Interaction:** Hover changes border/background; keyboard focus has a visible ring.
- **Internal Padding:** 24px (`py-6`/`px-6`), 24px gap between sections (`gap-6`). Header uses a `@container` grid with an optional right-aligned action slot.

### Inputs / Fields

- **Style:** Transparent/white background, hairline `border-input`, `rounded-md`, `shadow-xs`, height 36px, padding 4px 12px.
- **Focus:** Border shifts to Signal Orange + 3px ring at 50% (`focus-visible:border-ring focus-visible:ring-ring/50 ring-[3px]`).
- **Error:** `aria-invalid` → destructive border + destructive ring. Placeholder uses `text-muted-foreground` — never lighter.
- **Disabled:** 50% opacity, `cursor-not-allowed`.

### Courses

The Courses label applies across the redesigned Community navigation, catalog and breadcrumbs. Catalog rows show the course title, author, summary, optional cover, status, learner count and progress starting at 0%. A short catalog features the learner’s first in-progress course with the same metadata, an ink progress bar and a Resume action. Create course uses the Outline button.

The enrolled overview gives the progress bar and the primary action one shared panel. Start course opens the first lesson. Resume names the unfinished lesson in both the featured catalog card and the course overview. The same lesson carries a neutral Next badge in the curriculum. Leave course lives in Course actions and opens a confirmation dialog. Review course opens the completed curriculum. Visitors see the lesson count and a written explanation of the locked rows. The Community shell’s Join owns the accent for outsiders, whose Enroll uses Ink.

The lesson player shows the course context, lesson position and a sticky curriculum rail. Preview shows course visibility and existing progress while keeping completion actions unavailable. On smaller screens a sheet opens the same ordered rows. Checkmarks identify completed lessons. Previous and Next are quiet text links in a separate skip group. Complete and continue saves before advancing and confirms the change. The final lesson uses Complete course. An issued certificate at partial progress is shown as a muted earlier issuance, and Certificate earned is reserved for full completion. Finishing every lesson opens a summary at the same course route. View certificate is primary when an issued certificate is available on the learner’s Work page, with Back to courses secondary. Browse courses is primary without a certificate. The parent links read Course overview from a lesson and Courses from an overview.

The Focus builder keeps title, save feedback and publication controls above the editor. The desktop outline header stays above its scroll region. Eligible staff authors change visibility in Course details through the existing staff action. Course details owns the visibility readout. The outline keeps the saved module title visible while a rename is pending and holds navigation until the save settles. On wide screens the right pane shows the selected draft with the learner renderer above the existing resources and quiz controls. The editor keeps its existing embed and file tools.

### Account entry and community membership

Account entry, recovery and invitation landing screens use one narrow form column aligned to the Hub content edge. Account entry uses the Account access kicker. The Hub header keeps navigation and the current auth page label. It omits its guest Join link on auth routes so the account form has the primary action. Sign-in and sign-up put enabled social providers above the email form, followed by an “or” divider when at least one is available. Use sentence-case labels, a password visibility toggle, and 44px minimum targets for fields and actions. The account form and return destination are available while the community lookup streams the title and companion. Join entry names the community the visitor is joining. Ordinary account entry names the community and explains that the visitor will return to the page they came from. Checkout names the community and explains that the visitor will return to the offer. The content-sized companion shows the community mark, available cover and a short introduction. Sign-in and sign-up also show the public member count when available. If there is no introduction, summarize the available spaces or use the general membership benefit. On small screens this panel follows the form. Generic entry and invitation screens keep the Town Square illustration on wide screens. Put the continuation before the form. Approval sign-up explains organizer review and points back to the community to check the decision. Existing-account links preserve the return destination through sign-in, verification and recovery. If sign-up returns an already-registered email, offer sign-in with the submitted address prefilled. Show friendly copy for known failures and the server’s message for other account-entry and recovery failures. Invite landings pair the inviter’s initials and invitation label with the community introduction, and reassure guests that the invitation carries through sign-up. Successful reset requests and pending verification use an in-page heading and a next action.

The theme-scoped community front door places the identity and available description in the header. A cover can sit above it. Public entry puts the flat access panel beside the introduction from the tablet breakpoint. Entry without public content uses a single reading column for identity, access and the scope note. On narrow screens the access panel follows the identity. Its sign-in action aligns with the join action and opens the standard sign-in dialog with the current page as the return destination. Public open entry explains that joining is immediate. The protected entry distinguishes private communities from members-only content in open communities and explains the viewer’s next step. When there is public content to explore, the access panel identifies the feed as a member benefit. The approval panel uses a review icon distinct from the members-only feed lock. The approval panel tells visitors to check back for a decision. Pending, invited, invite-only, unavailable and lapsed states use the members-only panel’s explanations. Lapsed members have a See membership options link. Subpages keep the shell’s join action. Offers use the shared Community extras heading and empty state. Outline membership controls yield the accent to a single purchase action. With several equal offers, each purchase action uses Outline. The ghost footer links return to the community first and open My payments second for signed-in viewers.

The visitor’s About section groups available facts and public faces with a visible member count. Omit the section when none of those facts or faces are available. Owners and admins get an Add a community description link in About when the description is missing. The public teaser uses existing reads for a few gallery photos and forum titles. A visible Events space gets an upcoming-event count in About, up to three compact event rows and a link to all events. The visitor sidebar leaves the event list to the front door. With no public items, list the spaces already visible in community navigation. If visibility also withholds those spaces, keep the admission flow and a single line explaining who can read the feed. Below the visitor’s front door, the Overview shows news, links, top ideas, liveness and reels when available. The member’s secondary column orders sections as About, news, links, upcoming events, top ideas, liveness and reels.

Member welcome steps sit before the feed and use a ruled checklist with a neutral progress bar. With no configured steps, the welcome panel leads to the feed. Account onboarding questions use one step at a time, native grouped choices, visible progress and Back and Skip controls. Back retains local answers. Checkout groups the offer description, price and billing cadence above the receipt address, consent and payment action. The receipt field defaults to the live account email and stays editable. The payment status panel distinguishes the order status and fulfillment message, thanks buyers once payment is received and marks required refunds with the destructive treatment. Account payments retain subscription management and receipts in ruled rows.

### Community setup

The Create community dialog uses a single form and a live preview above a stronger scrim. On wide screens the preview sits beside the form across a hairline divider. On small screens it follows the name field and the controls use 44px targets. The fields scroll within the dialog so the Create action stays visible. The name supplies the default public address. The preview shows the default theme’s catalog colors and cover when it has one. It pairs the community name with a letter badge. The preview, landing and copy control use the same absolute locale-free URL from the public origin helper. The preview mutes the origin and path prefix. Edit address opens a labelled inline field with live availability and a return to the name-derived address. Availability appears with a success cue. An address in use marks the web address section or its inline field with the destructive outline. The conflict message and recovery choices sit beneath the address. Up to two free address alternatives verified by the existing lookup use text-sized buttons and preserve the community name. The same group includes the name-derived address option. The buttons wrap on narrow screens. A collision disables Create community, the dialog’s one primary action. If the database rejects a duplicate name separately, that message appears under the name field. The disabled action uses the neutral secondary fill and muted text. Community settings disclose the optional description, joining policy and listing controls. The collapsed summary shows the current access choices. The footer states that starting is free and requires no card, and names the features an owner can use for free. Paid offers are configured separately.

An owner sees the first-week confirmation on Overview for seven days after creation. The confirmation states who can see and join the community and gives the links to the public page and General settings the same text treatment. Below it, a ruled checklist uses consistent action rows. The first row expands and focuses the Home composer inline. The draft stays mounted when the row collapses. Its plain Write post button carries Signal Orange until the editor opens or a first post exists. The active Post button uses Ink, with the Home composer’s neutral disabled treatment and explanation when publishing is unavailable. The Community shell supplies the cover for an uploaded banner or a saved look with artwork. Its unread badges keep their existing shell styling. The checklist reads posts, member count and the saved look or banner for progress. Its sharing row leads with the public address and a secondary invite action, and explains when to use invites. Invite-only communities lead with the invite link. The lead copy action is Outline and the secondary copy action is Ghost. Its labelled Choose a look action opens Themes. Invite-only communities without an eligible link continue in Settings → Invites. The first-week activity feed omits the owner’s own join. The optional event row opens the existing event creation form. The first-week checklist uses the same shell navigation as other community pages. Invite friends stays in Community navigation, and Getting started stays in the sidebar and mobile More menu when eligible. The first-week news panel omits an empty feed when it has no directory link.

### Switches

The shared Switch uses Signal Orange by default. Use `tone="ink"` for groups that show several independent choices at once, such as notification preferences. The thumb contrasts with the track in both states. Keep the control visually compact while reserving a 44px hit area on phones.

### Badges

- **Shape:** Pill (`rounded-full`), 0.75rem, font-medium, padding 2px 8px, optional 12px leading icon.
- **Variants:** Default (Signal Orange fill), Secondary (muted), Destructive, **Success / Warning / Info** (soft status pills — `bg-{token}/15 text-{token}`, built on the semantic status tokens), Outline (bordered, transparent), Ghost, Link.
- **Status vs. category:** use `success`/`warning`/`info`/`destructive` for _states_; use `secondary` (neutral) for _categories_ (difficulty, type, tags) and let the label carry the meaning.

### Badge emblems

- **One component:** `BadgeEmblem` draws every earned badge, award and (owner-only) locked badge in code from catalog data — never a trophy icon, image or pill. Sizes `sm` 24px (dashboard You card, `/members` roster, linked Overview showcase, other tiers), `md` 48px (track leaders, milestones, limited editions and awards on the redesigned Badges tab), `lg` 96px (badge detail and the original Overview showcase and track leaders). Stroke weights are set per size in screen pixels, so each size is drawn crisp rather than scaled; the tier III pattern is dropped at `sm`.
- **Silhouette per track:** Regular ticket, Host arch, Challenger shield, Writer dog-eared page, Builder hexagon, Learner pentagon, Teacher octagon, Connector quatrefoil, Agent wrangler rounded square, Benchmarker diamond, Streak drop. Milestones share a plain circle, the limited edition is a rosette, awards are a medal on a ribbon. Glyphs are lucide line icons, one per track.
- **Tier ring:** I a hairline outline, II a double hairline, III a solid band in the track's ink with a fine dotted pattern. The silhouette never changes with the tier.
- **Flat:** emblems carry no shadow. The limited edition's sheen is the one motion: it sweeps across on hover, and under `prefers-reduced-motion` rests as a static highlight.
- **The earning moment:** `BadgeCelebration` (mounted once in the session chrome) shows a member's unseen badges one at a time in a dialog, with one authored entrance: the `lg` emblem arrives (`animate-emblem-arrive`) and a ring in the badge's ink is drawn once around it (`animate-emblem-ring`), both only behind `motion-safe:`, so under reduced motion the emblem and ring are simply there. "Show on my profile" is the dialog's one primary action; Share and See badges are outline. The Overview showcase and earned badge entries in the redesigned Badges tab link to the existing badge share page (`/members/[id]/badges/[slug]`). The detail uses a single flat panel inside the profile frame. Its Open Graph image draws the same `BadgeEmblem` with literal dark-theme colours (`emblemPalette`).
- **Locked (owner only):** an outline in `muted-foreground`, no fill, with progress to that tier traced along the outline in `foreground` from the top. Visitors never see locked badges.
- **Accessible name:** "Writer, tier II, earned March 3, 2026" / "Writer, tier III, locked, 3 of 15" / "Writer, tier I, being added" when the metric already meets a tier the engine has not recorded yet (progress never reads "12 of 1"). EN and NL, locale dates, built by `useEmblemLabel()` and passed as `label`; leave `label` out only where adjacent text already says all of it.
- **Server-rendered:** `BadgeEmblem` has no client hooks, so lists like the `/members` roster hydrate nothing; only the limited-edition sheen (`EmblemSheen`, needs `useId`) is a client child.

### Discovery cards and magazine covers

Legacy homepage community cards have full borders, 14px corners, 12px padding on phones and 16px from `sm`, real logos or initials, a two-line name and description, and a real member count. Decorative strips are 64px on phones and 96px from `sm`.

Redesigned directory cards have a still 112px streetscape on phones and 128px from `sm`. The slug seeds the house geometry. The sign shows the first word of the community name, and the member count determines how many figures appear. A real intent sets the landmark beside the house, and the next event's place sets the skyline. The art uses the Hub's light or dark tokens. The directory supplies no saved look or banner. Cards without a description show available activity, membership and the next event, with the event date and place on their own line. Quiet cards can end with just the member count and join action. A ruled footer holds those controls. Join and Request to join both use Outline. Successful joins show Joined with an Open link to the same community. Approval requests show Requested. On success, focus moves within the footer without scrolling.

The results heading, count, and removable search, location, and intent filters share one toolbar. The chips wrap below the heading and count on phones. Start a community and Explore the square are secondary actions. The Explore scene and its caption share a frame. The caption shows the street legend or the selected house's name, real activity, Visit, and any available join control. Tab moves among the houses and empty lot. Enter follows the house link. Down Arrow moves focus into its caption and announces the caption politely. Escape returns focus to the house. Hover and focus update the visible caption silently.

Visibility comes from the existing read model. A lock identifies approval and invite-only cards. A private community's card omits the withheld member count and draws its house without people for an outsider (ADR-0050).

On My communities, a single browse link sits at the section heading. Ruled rows lead back to the community and keep elevated roles, organizer actions, requests and invitations beside the link. The searchable shell switcher pins the Hub, Discover and My communities beneath the active memberships. Both surfaces use the shell’s existing unread room state and show role labels for owners, admins and moderators. The desktop switch rail shows active memberships. Community More keeps the searchable switcher, My communities heading and See all entry visible when the membership list is empty or fails. The same switcher keeps the destinations and membership retry reachable.

Magazine tiles link directly to the newest discoverable issue for each magazine. Uploaded covers keep a 3:4 shape; missing covers are typeset from the real magazine name, issue number and issue title. The issue date, title and community remain visible outside decorative cover art. Preserve reading access through the shared server read model.

### Navigation

- **Style:** Quiet by default — Geist Sans or the mono `/ LABEL` for context nav, `text-muted` at rest, Ink/Signal-Orange on active. Hover is a subtle `bg-secondary/50` bed, never an aggressive fill.
- **Active state.** Use weight and a visible edge or underline on active rows. Both redesigned frames keep controls and unread badges neutral, leaving the primary action to the child page or the eligible Join control.
- **Overflow:** Dropdowns/menus must use native `<dialog>`/popover or a portal — never `position:absolute` inside an `overflow:hidden`/`auto` container, or they clip.

### Section Label (signature)

The house kicker, now a shared primitive: `<SectionLabel>` (`src/components/ui/section-label.tsx`). Renders a monospace, muted, ruled marker with a leading `/ ` — e.g. `<SectionLabel>Communities</SectionLabel>` → `/ COMMUNITIES`. Props: `as` (element), `bordered`, `marker`. **Always use this instead of re-typing `font-mono text-xs tracking-wider text-muted-foreground`.** The single most recognizable element of the system — only as a real section divider.

### Builder access

Community Integrations follows a grouped settings list. The Community Settings directory groups destinations by setup, people and access, content, and operations. A quiet Danger zone follows the directory grid. The sticky detail rail scrolls its regular groups independently and pins the Danger zone below them with a destructive heading. On wide settings screens the Community shell keeps the icon rail and uses a narrower space sidebar. The sidebar links and switcher share one scroll area so Manage and the utility links remain reachable. Narrow layouts show the current destination and an All settings link back to the searchable directory. Integrations summarizes the account agent’s access and links to its dashboard. Community calendar controls live in their own section and inherit the community’s tokens and heading face. The redesigned agent dashboard tabs use Ink text and a bottom rule for the selected tab.

The agent dashboard is the home for account-wide keys, MCP connection and webhooks. The credential shows its prefix and creation time. Permissions are visible with the key. A newly issued key starts masked, with controls to show or hide it and copy the full value. Rotation and revocation share a confirmation with the key prefix, impact on clients, and latest recorded agent call when available. Revocation also names the agent.

Connect uses progressive disclosure for terminal and client-specific instructions, including the copyable Claude CLI JSON file. First-time Claude setup also offers invite-code generation and the existing account connection status check. The copyable MCP configuration precedes an authenticated handshake. Passing the handshake confirms the key works. The activity line waits for an agent call recorded after key issuance and then shows its time. Failure banners use an HTTP code when supplied, a plain reason, recovery guidance and one retry. The webhook shows the latest test from this visit above the destination form. Verification help includes an inline link. A signing secret appears only after creation, approval or rotation and can be copied until dismissed or the page is left. With an active key and supported configuration, Signing and verification offers rotation, and the fresh reveal puts Rotate beside Copy. Other configurations show the remove and recreate instructions. The setup guide opens with the choice between connecting an assistant with a key and letting an agent register itself. Technical registration instructions and local Hub commands sit lower down in disclosures for self-hosting developers.

### Storyline timeline and evidence

The story reader in `src/components/news/storyline-reader.tsx` uses the Hub reading frame and neutral tokens.

- **Chronology:** an ordered list with a neutral hairline rail, outlined circular markers, and ruled entries. Dates and latest-entry metadata use Geist Mono; article titles, editorial context, and explanations use Geist Sans. Undated coverage is separated from the dated sequence.
- **Reading measure:** narrative sections use a narrower column within the default page frame; the timeline stays single-column on mobile and desktop. Story index rows put metadata alongside the narrative from the small breakpoint and below it on smaller screens.
- **Evidence:** native disclosure controls reveal source excerpts and connection explanations on demand. Source links are underlined; disclosure controls use the existing focus ring and underline on hover where implemented. The rail and quote borders carry structure, not an accent stripe.
- **Continuity:** the header provides the latest update and an anchor to its timeline entry. Related stories remain flat, divided rows. No graph, elevated card stack, extra accent palette, or animation is introduced by this pattern.
- **Shared controls:** story search and staff editing reuse the existing Button, Input, Textarea, confirmation, and loading/empty/error primitives. Missing Dutch editorial text is identified explicitly alongside its English fallback.

### Shared primitives (use, don't reinvent)

The consistency debt was largely hand-rolled re-implementations. Reach for these:

- **`<SegmentedControl>`** (`ui/segmented-control.tsx`) — accessible radio-backed toggle (keyboard + SR for free). Replaces bespoke pill-button pairs.
- **`<ChoiceChips>`** (`ui/choice-chips.tsx`) — a wrapping row of radio-backed pill chips for one choice from a data-driven list (feed topics, gallery categories); the chosen chip is ink, never orange. Topic chip labels come from `topicLabel()` / `topicText()` (`lib/communities/topic-label.ts`).
- **`<RelativeTime date>`** (`ui/relative-time.tsx`) — localized "2 hours ago" via next-intl. Replaces hand-rolled `timeAgo()` (was English-only).
- **`<Avatar>` + `getInitials()`** (`ui/avatar.tsx`, `lib/avatar.ts`) — never re-derive initials inline.
- **`<Progress indicatorClassName>`** (`ui/progress.tsx`) — pass `bg-success` for a completed bar; never hand-roll a `<div>` bar.
- **`<Skeleton>` / `<EmptyState>` / `<ErrorState>`** (`ui/skeleton.tsx`, `ui/empty-state.tsx`, `ui/error-state.tsx`) — the three data states. Skeletons (not spinners) for loading; an EmptyState that teaches a next action (not "nothing here"); an ErrorState with retry for failed fetches.
- **`useRequireAuth()`** (`auth/auth-required-dialog.tsx`) — the one guest-gate for actions. `requireAuth(action, intent)` runs the action if signed in, else opens the branded sign-in/sign-up dialog; `promptAuth(intent)` opens it imperatively. The dialog preserves the current page so sign-in returns the user where they were (see `lib/auth-redirect.ts`).

### Named Rule (auth gating)

**The Gate-Before-Fail Rule.** A guest must never click an enabled control that then fails. Pick the gate by surface:

- **Member-only _pages_** → hard gate: server `getSession()` → `redirect("/auth/signin?redirect=<path>")` (mirror `dashboard/layout.tsx`, `blog/write`). Never render a member-only form and let it fail on submit.
- **Primary _actions_** (enroll, register, post, submit, vote-as-button, create) → soft gate: wrap in `requireAuth(() => mutate(...), "Sign in to …")`. Never call `.mutate()` directly from a guest-reachable handler.
- **Inline icon actions** (vote arrows, single-glyph toggles) → the one sanctioned exception: render `disabled` with a `title="Sign in to …"` tooltip. Use only here, not for primary actions.

`protectedProcedure` is the server backstop, not the UX — relying on it alone produces a raw `UNAUTHORIZED` toast, a silent no-op, or a doomed half-filled form. Banned guest treatments: silent `onClick` early-return, static non-clickable "log in to…" text, raw `error.message` rendered to the user, and ungated `.mutate()`.

### Named Rule (data states)

**The No-Silent-Failure Rule.** Every data fetch handles three states explicitly: loading → `<Skeleton>`; error → `<ErrorState onRetry>` (or hide, for purely supplementary widgets); empty → `<EmptyState>` (or hide). **Never** `if (!data) return null` as the only branch — a failed load must be distinguishable from "nothing here." Errored core sections show the error + retry; only optional/supplementary widgets may stay quietly absent.

## Do's and Don'ts

### Do:

- **Do** keep the body background pure white (`oklch(1 0 0)`) or true dark (`oklch(0.145 0 0)`). Carry warmth through copy, imagery, and the accent — never a tinted cream surface. Only a community's look, inside the community frame, paints a tinted canvas, and only from the catalog (Community themes).
- **Do** ration Signal Orange to ≤10% of a screen (the One Voice Rule). At most one primary action, one active state; equal peer actions use the Ink button instead.
- **Do** use the monospace `/ LABEL` as the one consistent section marker, and only there.
- **Do** define surfaces with full hairline borders and tonal layering; reserve shadows for floating or responding elements.
- **Do** pair every status color with a non-color cue (icon, label, pattern) — leaderboards, validation, charts, agent-vs-human.
- **Do** express all status color through the four semantic tokens (`success`/`warning`/`info`/`destructive`) — use `bg-success/15 text-success` for soft badges, `bg-success text-success-foreground` for solid fills.
- **Do** test headings and labels in both English and Dutch; layouts must absorb longer NL strings without overflow.
- **Do** give every element that shows member-written text `dir="auto"`, and use logical sides (`ps-*`, `border-s-*`, `text-start`) around it (the Writer's-Direction Rule).
- **Do** give every Framer Motion animation a `prefers-reduced-motion` fallback, and ensure reveals enhance already-visible content rather than gating it.
- **Do** keep body text ≥4.5:1 (large ≥3:1); never push `text-muted` lighter than `oklch(0.556 0 0)` on white.

### Don't:

- **Don't** ship a **generic SaaS template** look: no cream/sand backgrounds, gradient hero text (`background-clip:text`), hero-metric blocks, or endless identical icon+heading+text card grids.
- **Don't** let app surfaces become a **cold, sterile dashboard** — density is fine, all-gray soulless admin panels are not.
- **Don't** drift toward **crypto/Web3 hype**: no neon-on-black, aggressive gradients, or "to the moon" energy.
- **Don't** go **corporate/stuffy**: no stock photography, navy-and-gray palettes, or jargon-heavy copy.
- **Don't** use a colored `border-left`/`border-right` stripe (>1px) as an accent on cards, list items, or alerts. Use full borders, background tints, or leading icons.
- **Don't** nest cards, and don't give resting cards heavy soft shadows.
- **Don't** stack extra eyebrows or `01 / 02 / 03` numbered markers on top of the `/ LABEL` system.
- **Don't** spend Geist Mono on warm human copy (bios, community descriptions) — that's how the square turns cold.
- **Don't** borrow chart colors into UI chrome.
- **Don't** use raw Tailwind palette classes (`text-green-600`, `bg-red-500/15`, `text-amber-600`, `text-zinc-400`) or hardcoded hex for status — map to `success`/`warning`/`info`/`destructive`. (~1,170 of these exist today; they are the consistency debt being retired.)
- **Don't** color a categorical attribute (challenge difficulty, post type, tags) as if it were a status — use a neutral Badge whose label carries the meaning.

### Chat and Messages

Room chat, the Hub inbox and parallel room windows share a flat transcript and the same avatar component and resolved photo or identicon URL. Use initials when the member has neither. Put the author and a localized timestamp at the start of each short consecutive run. If the displayed minute changes inside the run, show the new timestamp below the message where it changes. Separate dates with a sticky hairline heading and mark the first unread message from the conversation’s opening read state. Keep dates and times in Geist Mono. Names, message text and controls use Geist Sans. Give the transcript its own scroll area and pin the composer below it. Reveal the message copy toolbar on hover, keyboard focus or a touch on the message. Rich-media controls stay with the media. The send control uses a neutral disabled state for an empty draft or an offline browser. Show a warning above the reading pane when offline or after a sustained reconnect attempt and a brief confirmation when back online. Keep the transcript at its latest message when it was already there before a notice resized it. Polling needs no notice.

Room pages sit flat inside the Community shell. Room details show the purpose, access and available member previews under the house kicker, followed by Copy room link, Open in a window and, for admins, the existing management flow and Room settings. An empty room introduces itself above the composer with its letter-mark, a welcome, its purpose and Copy room link, and the composer placeholder names the room. A short conversation sits at the bottom, next to the composer. Message text keeps a 72-character measure. Each day is a heading one level below the conversation title, followed by a list of messages. Members write links as bare addresses or `[label](address)`, which show the label. A label that reads as another site’s address shows the real address instead. The redesigned composer keeps one Attach button for files, pictures and videos, and reveals bold, italic, link and list tools behind a formatting toggle. Pasting an address over selected words links them. Public and private lobbies show their own join or request action. A pending request has its own status. The room details offer Open in a window from the tablet breakpoint. A parallel window keeps the same transcript and composer in the flush window body, with its title bar handling minimize, maximize and close.

Messages uses a full-width single-column inbox and conversation on mobile, a master–detail layout from `lg`, and an optional 18rem docked profile pane from `xl`. The desktop inbox previews the most recently active conversation the viewer has already read. Unread conversations stay unread until opened. Active rows use inset ink and unread rows use bold names with a count. The Messages badge opens the Unread view and the Spaces badge clears when its room is read. Attach the notification count to the bell and label Notifications in the desktop Messages header. The New message button keeps the same ink treatment when a conversation is open. The Messages header leads with the page title and its named community return link. Below 360px the title is for screen readers only, so the return link keeps its room; the mobile bar marks Messages as current. On a direct Hub entry, link to My communities.

Keep the open conversation in view when the inbox filter or viewport changes. Save unsent text and GIFs per account and conversation so a reopened room or DM restores its draft. In a room window, Escape closes from non-editing controls only after input method composition ends.

### Community and account settings

Community settings uses ruled lists and the Community shell’s scoped theme. The index searches localized action and page names, descriptions, group labels, field labels and relevant synonyms as the user types. Each result shows its group and highlights matched words. Action and field results name the action or field together with its settings page. Arrow keys move through results, Enter opens the focused result, and Escape returns focus to the search. Action and field results focus the control or its entry point on the existing route. Member removal and banning focus the roster search with a hint for the row action menu. Owner-only destinations use the same visibility rules as the rail. The Danger zone leads to ownership transfer for the owner and magazine deletion for owners and admins of communities with magazines. Refunds sit under Operations.

Settings that edit a draft use an explicit Save action and show Unsaved changes with Discard. Links, router-driven navigation and browser Back and Forward use the shared confirmation when leaving a dirty draft. The browser protects drafts when leaving the document. Saving displays Saved briefly while the Save button is disabled. General explains why an existing description needs replacement text when the description field is cleared.

Spaces visibility and order, Classroom policies, Autonomy, Acquire and Paid entry save when the user changes a control. Show the proposed value or order while saving. On failure, return the control to its last confirmed state and offer Retry in the inline status. The Spaces order list shows editable space names. The Community sidebar and breadcrumb label the classroom Courses. Each visibility switch describes its current state. The Archived rooms list shows saved archives with a Restore action per room. Create room and inline editing use secondary buttons. Turning off a room switch opens the same confirmation as the Archive button. The confirmation explains access and restoration. Turning a room switch on saves immediately. Destructive confirmations use neutral focus rings and reserve red for the destructive action or error. Expired and used-up invites have subdued text and a status label.

Below the detail breakpoint, navigation returns to the directory from each settings screen. The magazine destination opens the editorial desk.

General separates the profile, access policies and images. The action bar shows whether edits are pending, saved or need a retry and offers discard when there is a draft. Member settings uses a responsive roster with status tabs, name or bio search and a role filter. The filter identifies when it covers only loaded members. Tab counts show a lower bound where more pages exist. Each active member shows their join date and one role indicator. Eligible rows use a role picker and a menu for removal and banning. Both actions confirm their consequences. The Spaces order includes hidden pages and archived rooms. Rows support dragging from a dedicated handle and keyboard movement through the arrow buttons. Visibility uses a bordered neutral switch with a filled thumb when on. Hidden pages and archived rooms retain their status labels. Disabled settings actions use a muted surface. Ownership transfer requires the exact community name and explains who can reverse it. Warnings use a neutral surface with a semantic border and icon. The theme preview inherits the scoped theme and uses a flat save and cancel bar.

Account overview and settings keep their dashboard tabs and profile panel in the Hub frame. The account settings index jumps to the existing sections for profile, onboarding answers, notifications, linked identities, the checklist and account deletion.
