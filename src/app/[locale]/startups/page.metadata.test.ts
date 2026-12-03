import type { Metadata } from "next";
import { createTranslator } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  STARTUPS_DIRECTORY_NAME,
  STARTUPS_DOCUMENT_TITLE,
  STARTUPS_META,
  startupsDirectoryJsonLd,
} from "@/lib/investigations/startups";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import nl from "../../../../messages/nl.json";

const catalogues = { en, fr, nl };

const state = vi.hoisted(() => ({
  locale: "en" as "en" | "fr" | "nl",
  totalPages: 1,
}));

vi.mock("server-only", () => ({}));

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  usePathname: () => "/en/startups",
  useRouter: () => ({ replace: () => undefined }),
}));

vi.mock("@/i18n/navigation", () => ({
  Link: () => null,
  redirect: () => {
    throw new Error("NEXT_REDIRECT");
  },
  usePathname: () => "/en/startups",
  useRouter: () => ({ replace: () => undefined }),
}));

vi.mock("next-intl/server", () => ({
  getLocale: async () => state.locale,
  getTranslations: async (
    input?: string | { locale?: string; namespace?: string },
  ) => {
    const explicit = typeof input === "object" ? input : undefined;
    const locale = (explicit?.locale ?? state.locale) as "en" | "fr" | "nl";
    const namespace = typeof input === "string" ? input : explicit?.namespace;
    return createTranslator({
      locale,
      messages: catalogues[locale],
      ...(namespace ? { namespace: namespace as never } : {}),
    });
  },
}));

vi.mock("@/server/db", () => ({ db: {} }));

vi.mock("@/server/better-auth/server", () => ({
  getSession: async () => null,
}));

vi.mock("@/server/awesome-ai-oss/operator", () => ({
  userIsHubOperator: async () => false,
}));

vi.mock("@/server/startups/queries", () => ({
  queryStartupDirectory: async (input: { query: { page: number } }) => ({
    items: [],
    page: Math.min(input.query.page, state.totalPages),
    totalPages: state.totalPages,
    total: 0,
    pageSize: 24,
    catalogTotal: 0,
    filterOptions: { regions: [], stages: [] },
    counts: {
      countries: [],
      categories: [],
      ai: { yes: 0, no: 0 },
      hiring: 0,
    },
  }),
}));

vi.mock("@/components/investigations/startups-page", () => ({
  StartupsPage: () => null,
}));

import { generateMetadata } from "./page";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function titleOf(meta: Metadata): string {
  if (typeof meta.title === "string") return meta.title;
  if (
    meta.title &&
    typeof meta.title === "object" &&
    "absolute" in meta.title
  ) {
    return text(meta.title.absolute);
  }
  return "";
}

beforeEach(() => {
  state.locale = "en";
  state.totalPages = 1;
});

describe("startups directory metadata", () => {
  it("sets the English title, description, social tags, canonical, and robots", async () => {
    const meta = await generateMetadata({ searchParams: Promise.resolve({}) });
    const title = titleOf(meta);
    expect(title).toBe(STARTUPS_DOCUMENT_TITLE);
    expect(title).toBe("AI & Tech Startups Directory | AIT Community");
    expect(meta.description).toBe(STARTUPS_META);
    expect(meta.robots).toEqual({ index: true, follow: true });
    expect(
      meta.openGraph && "title" in meta.openGraph && meta.openGraph.title,
    ).toBe(title);
    expect(
      meta.openGraph &&
        "description" in meta.openGraph &&
        meta.openGraph.description,
    ).toBe(STARTUPS_META);
    expect(meta.twitter && "title" in meta.twitter && meta.twitter.title).toBe(
      title,
    );
    expect(
      meta.twitter && "description" in meta.twitter && meta.twitter.description,
    ).toBe(STARTUPS_META);
    expect(meta.alternates?.canonical).toBe(
      "https://www.aitcommunity.org/en/startups",
    );
    expect(meta.alternates?.languages).toMatchObject({
      en: "https://www.aitcommunity.org/en/startups",
      nl: "https://www.aitcommunity.org/nl/startups",
      fr: "https://www.aitcommunity.org/fr/startups",
      "x-default": "https://www.aitcommunity.org/en/startups",
    });
  });

  it("keeps a self canonical on later pages and for other locales", async () => {
    state.totalPages = 4;
    const pageTwo = await generateMetadata({
      searchParams: Promise.resolve({ page: "2" }),
    });
    expect(pageTwo.robots).toEqual({ index: true, follow: true });
    expect(pageTwo.alternates?.canonical).toBe(
      "https://www.aitcommunity.org/en/startups?page=2",
    );
    expect(pageTwo.pagination?.previous).toBe(
      "https://www.aitcommunity.org/en/startups",
    );
    expect(pageTwo.pagination?.next).toBe(
      "https://www.aitcommunity.org/en/startups?page=3",
    );

    state.locale = "nl";
    state.totalPages = 1;
    const dutch = await generateMetadata({
      searchParams: Promise.resolve({}),
    });
    expect(titleOf(dutch)).toBe(nl.investigationsStartups.documentTitle);
    expect(titleOf(dutch)).not.toBe(STARTUPS_DOCUMENT_TITLE);
    expect(dutch.description).toBe(nl.investigationsStartups.metaDescription);
    expect(dutch.alternates?.canonical).toBe(
      "https://www.aitcommunity.org/nl/startups",
    );
    expect(dutch.robots).toEqual({ index: true, follow: true });
  });

  it("noindexes a filtered directory and points its canonical at the unfiltered page", async () => {
    const meta = await generateMetadata({
      searchParams: Promise.resolve({ q: "acme", ai: "1" }),
    });
    expect(meta.robots).toEqual({ index: false, follow: true });
    expect(meta.alternates?.canonical).toBe(
      "https://www.aitcommunity.org/en/startups",
    );
  });

  it("names the JSON-LD ItemList and keeps it to the supplied page", () => {
    const data = startupsDirectoryJsonLd([
      {
        id: "one",
        name: "One",
        homepage: "https://one.example",
        category: "models",
        sources: [],
        region: null,
        lat: null,
        lng: null,
        country: null,
        stage: null,
        logoUrl: null,
        description: null,
        founders: [],
        investors: [],
        exitStatus: null,
        acquirer: null,
        exitOn: null,
        jobsUrl: null,
        listedOn: "2026-01-01",
        slug: "one",
        openRoleCount: 0,
      },
    ]);
    expect(data.name).toBe(STARTUPS_DIRECTORY_NAME);
    expect(data.itemListElement).toHaveLength(1);
    expect(fr.investigationsStartups.documentTitle).not.toBe(
      en.investigationsStartups.documentTitle,
    );
  });
});
