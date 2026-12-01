import { describe, expect, it } from "vitest";

import {
  STARTUPS_DIRECTORY_NAME,
  STARTUPS_DOCUMENT_TITLE,
  STARTUPS_META,
  STARTUPS_PAGE_SIZE,
  applyStartupDirectoryQuery,
  parseStartupDirectoryQuery,
  startupsDirectoryJsonLd,
  type StartupPublicCard,
} from "./startups";
import {
  buildStartupDirectoryPage,
  startupLikeContains,
  startupSearchCategoryIds,
  startupSearchMatchesUsesAiLabel,
} from "./startup-directory-page";

function card(
  index: number,
  overrides: Partial<StartupPublicCard> = {},
): StartupPublicCard {
  const listed = new Date(Date.UTC(2026, 0, 1) + index * 86_400_000)
    .toISOString()
    .slice(0, 10);
  return {
    id: `co-${index}`,
    name: `Company ${index}`,
    homepage: `https://co-${index}.example`,
    category: index % 5 === 0 ? "agents" : "models",
    sources: [`https://co-${index}.example/about`],
    region: index % 3 === 0 ? "Berlin, Germany" : "Paris, France",
    lat: null,
    lng: null,
    country: index % 3 === 0 ? "DE" : "FR",
    stage: index % 2 === 0 ? "Seed" : null,
    logoUrl: null,
    description: "Sourced one-line description for the directory card.",
    founders: [],
    investors: [],
    exitStatus: null,
    acquirer: null,
    exitOn: null,
    jobsUrl: null,
    listedOn: listed,
    slug: `company-${index}`,
    openRoleCount: index % 7 === 0 ? 2 : 0,
    usesAi: index % 4 === 0 ? true : index % 4 === 1 ? false : null,
    ...overrides,
  };
}

describe("startup directory page payload", () => {
  const catalog = Array.from({ length: 60 }, (_, index) => card(index));
  const query = parseStartupDirectoryQuery({});

  it("returns only the current page of 24 rows", () => {
    const page = buildStartupDirectoryPage(catalog, query, "en");
    const expected = applyStartupDirectoryQuery(catalog, query, "en").slice(
      0,
      STARTUPS_PAGE_SIZE,
    );

    expect(page.items).toHaveLength(STARTUPS_PAGE_SIZE);
    expect(page.items.map((item) => item.id)).toEqual(
      expected.map((item) => item.id),
    );
    expect(page.total).toBe(60);
    expect(page.page).toBe(1);
    expect(page.totalPages).toBe(3);
    expect(page.pageSize).toBe(24);
    expect(page.catalogTotal).toBe(60);
    expect(JSON.stringify(page.items)).not.toContain("Company 0");
    expect(JSON.stringify(page)).not.toContain('"id":"co-0"');
  });

  it("serves the requested page, search, and filters without the rest of the catalog", () => {
    const pageTwo = buildStartupDirectoryPage(
      catalog,
      parseStartupDirectoryQuery({ page: "2" }),
      "en",
    );
    expect(pageTwo.page).toBe(2);
    expect(pageTwo.items).toHaveLength(24);
    expect(pageTwo.items[0]?.id).toBe(
      applyStartupDirectoryQuery(catalog, query, "en")[24]?.id,
    );

    const hiring = buildStartupDirectoryPage(
      catalog,
      parseStartupDirectoryQuery({ hiring: "1" }),
      "en",
    );
    expect(hiring.total).toBe(
      catalog.filter((row) => row.openRoleCount > 0).length,
    );
    expect(hiring.items.every((row) => row.openRoleCount > 0)).toBe(true);

    const ai = buildStartupDirectoryPage(
      catalog,
      parseStartupDirectoryQuery({ ai: "1", category: "agents" }),
      "en",
    );
    expect(
      ai.items.every((row) => row.usesAi === true && row.category === "agents"),
    ).toBe(true);
    expect(ai.total).toBe(
      catalog.filter((row) => row.usesAi === true && row.category === "agents")
        .length,
    );

    const search = buildStartupDirectoryPage(
      catalog,
      parseStartupDirectoryQuery({ q: "Company 12" }),
      "en",
    );
    expect(search.items.map((row) => row.name)).toEqual(["Company 12"]);
    expect(search.total).toBe(1);
  });

  it("keeps filter counts for the whole catalog and a page payload under 500 KB", () => {
    const page = buildStartupDirectoryPage(catalog, query, "en");
    expect(page.filterOptions.regions).toEqual([
      "Berlin, Germany",
      "Paris, France",
    ]);
    expect(page.filterOptions.stages).toEqual(["Seed"]);
    expect(page.counts.hiring).toBe(
      catalog.filter((row) => row.openRoleCount > 0).length,
    );
    expect(page.counts.ai.yes).toBe(
      catalog.filter((row) => row.usesAi === true).length,
    );
    expect(page.counts.ai.no).toBe(
      catalog.filter((row) => row.usesAi === false).length,
    );
    expect(page.counts.countries).toEqual([
      {
        code: "FR",
        count: catalog.filter((row) => row.country === "FR").length,
      },
      {
        code: "DE",
        count: catalog.filter((row) => row.country === "DE").length,
      },
    ]);
    expect(
      page.counts.categories.reduce((sum, row) => sum + row.count, 0),
    ).toBe(catalog.length);

    const fullCatalog = Array.from({ length: 13040 }, (_, index) =>
      card(index),
    );
    const fullBytes = Buffer.byteLength(JSON.stringify(fullCatalog));
    const pageBytes = Buffer.byteLength(
      JSON.stringify(
        buildStartupDirectoryPage(
          fullCatalog,
          parseStartupDirectoryQuery({}),
          "en",
        ),
      ),
    );
    expect(fullBytes).toBeGreaterThan(500_000);
    expect(pageBytes).toBeLessThan(500_000);
    expect(pageBytes).toBeLessThan(fullBytes / 20);
  });

  it("matches category and Uses AI labels the SQL search uses", () => {
    expect(startupSearchCategoryIds("modellen", "nl")).toEqual(["models"]);
    expect(startupSearchCategoryIds("models", "en")).toEqual(["models"]);
    expect(startupSearchMatchesUsesAiLabel("gebruikt ai", "nl")).toBe(true);
    expect(startupSearchMatchesUsesAiLabel("unrelated", "en")).toBe(false);
    expect(startupLikeContains("100%_ai")).toBe("%100\\%\\_ai%");
  });
});

describe("startup directory document metadata", () => {
  it("names the ItemList for the current page only", () => {
    const cards = Array.from({ length: 30 }, (_, index) => card(index));
    const page = buildStartupDirectoryPage(
      cards,
      parseStartupDirectoryQuery({}),
      "en",
    );
    const data = startupsDirectoryJsonLd(page.items);
    expect(data.name).toBe(STARTUPS_DIRECTORY_NAME);
    expect(data.name).toBe("AI & Tech Startups Directory");
    expect(data.itemListElement).toHaveLength(24);
    expect(STARTUPS_DOCUMENT_TITLE).toBe(
      "AI & Tech Startups Directory | AIT Community",
    );
    expect(STARTUPS_META).toBe(
      "Browse verified AI and tech startups across Europe and beyond. Search companies, spot who uses AI and is hiring, or submit your startup free on AIT.",
    );
    expect(STARTUPS_META.length).toBeLessThanOrEqual(160);
  });
});
