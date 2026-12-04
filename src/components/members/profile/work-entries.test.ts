// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { ProfileWork } from "@/server/members/profile-work";

import { recentWork, toWorkEntries } from "./work-entries";

const empty = { items: [], hasMore: false };
const NOW = new Date("2026-10-02T12:00:00Z");

const work: ProfileWork = {
  portfolio: empty,
  articles: {
    items: [
      {
        id: 1,
        title: "A",
        href: "/magazines/weekly/issue-1/a",
        publishedAt: "2026-03-01T00:00:00Z",
      },
    ],
    hasMore: false,
  },
  projects: {
    items: [
      {
        id: 2,
        title: "P",
        slug: "p",
        stage: "mvp",
        createdAt: "2026-05-01T00:00:00Z",
      },
    ],
    hasMore: false,
  },
  courses: {
    items: [
      {
        id: 3,
        title: "C",
        slug: "c",
        communitySlug: "club",
        createdAt: "2026-01-01T00:00:00Z",
      },
    ],
    hasMore: false,
  },
  certificates: {
    items: [
      {
        kind: "hackathon",
        id: "h1",
        title: null,
        challengeSlug: null,
        outcome: "winner",
        issuedAt: "2026-04-01T00:00:00Z",
      },
      {
        kind: "hackathon",
        id: "h2",
        title: "Named",
        challengeSlug: "rag-hack",
        outcome: "participant",
        issuedAt: "2026-03-15T00:00:00Z",
      },
      {
        kind: "course",
        id: "k1",
        title: "C",
        courseSlug: "c",
        communitySlug: "club",
        issuedAt: "2026-02-01T00:00:00Z",
      },
    ],
    hasMore: false,
  },
  events: {
    items: [{ id: 4, title: "E", slug: "e", date: "2026-06-01T00:00:00Z" }],
    hasMore: false,
  },
};

describe("toWorkEntries", () => {
  it("links each item to its own page", () => {
    const entries = toWorkEntries(work, NOW);
    // The server decides an article's page: the blog or its magazine issue.
    expect(entries.articles[0]?.href).toBe("/magazines/weekly/issue-1/a");
    expect(entries.projects[0]?.href).toBe("/launchpad/p");
    expect(entries.courses[0]?.href).toBe("/communities/club/classroom/c");
    expect(entries.events[0]?.href).toBe("/events/e");
    expect(entries.certificates.map((c) => c.href)).toEqual([
      null,
      "/communities",
      "/communities/club/classroom/c",
    ]);
    expect(entries.certificates.map((c) => c.detail)).toEqual([
      { type: "certificate", outcome: "winner" },
      { type: "certificate", outcome: "participant" },
      { type: "certificate", outcome: "course" },
    ]);
  });
});

describe("recentWork", () => {
  it("takes the newest items across every list", () => {
    expect(recentWork(work, 3, NOW).map((e) => e.key)).toEqual([
      "event-4",
      "project-2",
      "certificate-h1",
    ]);
  });

  it("puts undated items last", () => {
    const undated: ProfileWork = {
      ...work,
      articles: {
        items: [{ id: 9, title: "U", href: "/blog/u", publishedAt: null }],
        hasMore: false,
      },
      projects: empty,
      courses: empty,
      certificates: empty,
    };
    expect(recentWork(undated, 5, NOW).map((e) => e.key)).toEqual([
      "event-4",
      "article-9",
    ]);
  });
});

describe("upcoming events", () => {
  const withUpcoming: ProfileWork = {
    ...work,
    events: {
      items: [
        { id: 4, title: "E", slug: "e", date: "2026-06-01T00:00:00Z" },
        { id: 5, title: "Soon", slug: "soon", date: "2026-11-01T00:00:00Z" },
      ],
      hasMore: false,
    },
  };

  it("labels an event that has not started as upcoming", () => {
    expect(
      toWorkEntries(withUpcoming, NOW).events.map((e) => e.detail),
    ).toEqual([null, { type: "upcoming" }]);
  });

  it("never lists an upcoming event as recent work", () => {
    expect(recentWork(withUpcoming, 10, NOW).map((e) => e.key)).not.toContain(
      "event-5",
    );
  });
});

describe("portfolio pieces", () => {
  const piece = {
    id: "p1",
    ownerId: "ada",
    title: "Old favourite",
    available: true,
    featured: true,
    createdAt: "2020-01-01T00:00:00Z",
  };
  const withPortfolio = (featured: boolean): ProfileWork => ({
    ...work,
    portfolio: { items: [{ ...piece, featured }], hasMore: false },
  });

  it("links to the piece in its owner's portfolio", () => {
    expect(toWorkEntries(withPortfolio(true), NOW).portfolio[0]?.href).toBe(
      "/portfolio/ada#piece-p1",
    );
  });

  it("is recent work even when nothing else is", () => {
    const only: ProfileWork = {
      portfolio: withPortfolio(false).portfolio,
      articles: empty,
      projects: empty,
      courses: empty,
      certificates: empty,
      events: empty,
    };
    expect(recentWork(only, 3, NOW).map((e) => e.key)).toEqual([
      "portfolio-p1",
    ]);
  });

  it("puts only the featured piece ahead of newer work", () => {
    expect(recentWork(withPortfolio(true), 2, NOW).map((e) => e.key)).toEqual([
      "portfolio-p1",
      "event-4",
    ]);
    expect(recentWork(withPortfolio(false), 2, NOW).map((e) => e.key)).toEqual([
      "event-4",
      "project-2",
    ]);
  });
});
