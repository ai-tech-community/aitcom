// @vitest-environment node
import { Writable } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import { expect, it, vi } from "vitest";
import type { PresentedRosterEntry } from "@/server/members/public-roster-read";
import { HubMembersDirectory } from "./hub-members-directory";

vi.mock("next-intl/server", () => ({
  getTranslations: () => (key: string, values?: Record<string, unknown>) =>
    key === "xp" ? `${values?.xp as string} XP` : key,
  getFormatter: () => ({
    number: (value: number) => new Intl.NumberFormat("en").format(value),
  }),
}));
vi.mock("@/i18n/navigation", () => ({ Link: "a" }));
vi.mock("@/server/db", () => ({ db: {} }));
vi.mock("@/server/better-auth/server", () => ({ getSession: () => null }));
vi.mock("@/components/members/roster-message-action", () => ({
  RosterMessageAction: () => null,
}));
vi.mock("./member-search-field", () => ({ MemberSearchField: () => null }));
vi.mock("./skill-search-field", () => ({ SkillSearchField: () => null }));
vi.mock("@/server/members/public-roster-read", () => ({
  loadPublicRosterSkills: async () => [],
  loadPublicRoster: async () => ({ items: [member], nextCursor: null }),
}));

const member: PresentedRosterEntry = {
  profile: {
    userId: "ada",
    displayName: "Ada",
    company: null,
    skills: ["TypeScript"],
    xp: 42,
    level: 1,
  },
  avatarUrl: null,
  badgeCount: 0,
  topBadges: [],
  hasAgent: false,
  social: { github: null, linkedin: null },
};

async function renderLeaderboard(filters: {
  q?: string;
  skill?: string;
  offset?: string;
}) {
  const page = await HubMembersDirectory({ ...filters, view: "leaderboard" });
  return new Promise<string>((resolve, reject) => {
    let html = "";
    const stream = new Writable({
      write(chunk: Buffer, _, done) {
        html += chunk.toString();
        done();
      },
    });
    stream.on("finish", () => resolve(html));
    stream.on("error", reject);
    const { pipe } = renderToPipeableStream(page, {
      onAllReady: () => pipe(stream),
      onError: reject,
    });
  });
}

it("keeps the overall rank on an unfiltered leaderboard page", async () => {
  const html = await renderLeaderboard({ offset: "50" });
  expect(html).toContain('start="51"');
  expect(html).toContain("#<!-- -->51");
  expect(html).toContain("42 XP");
});

it.each([{ q: "Ada" }, { skill: "TypeScript" }])(
  "keeps XP but hides ranks when results are filtered by %o",
  async (filters) => {
    const html = await renderLeaderboard(filters);
    expect(html).toContain("Ada");
    expect(html).toContain("42 XP");
    expect(html).not.toContain("<ol");
    expect(html).not.toContain("#<!-- -->1");
  },
);

it("links to a member's portfolio and says when they take on work", async () => {
  expect(await renderLeaderboard({})).not.toContain("/portfolio/ada");
  member.portfolio = { available: false };
  const published = await renderLeaderboard({});
  expect(published).toContain('href="/portfolio/ada"');
  expect(published).not.toContain("available");
  member.portfolio = { available: true };
  expect(await renderLeaderboard({})).toContain("available");
});
