import { describe, expect, it, vi } from "vitest";
import { getEmailBrand } from "./email-brand";

type BrandDatabase = Parameters<typeof getEmailBrand>[0];
function fixture() {
  const findFirst = vi
    .fn()
    .mockResolvedValue({
      name: "Canal Club",
      logoUrl: "/canal.png",
      bannerUrl: "/evening.jpg",
      bannerAlt: "At the workbench",
      description: "Neighbors making things.",
    });
  const execute = vi.fn().mockResolvedValue({ rows: [{ theme_id: "canal" }] });
  return {
    database: {
      query: { communities: { findFirst } },
      execute,
    } as unknown as BrandDatabase,
    findFirst,
    execute,
  };
}

describe("mail sender lookup", () => {
  it("uses the community's saved logo and theme, and skips lookup for platform mail", async () => {
    const { database, findFirst } = fixture();
    expect(await getEmailBrand(database, null)).toBeUndefined();
    expect(findFirst).not.toHaveBeenCalled();
    expect(await getEmailBrand(database, "canal-club")).toEqual({
      name: "Canal Club",
      logoUrl: "/canal.png",
      bannerUrl: "/evening.jpg",
      bannerAlt: "At the workbench",
      description: "Neighbors making things.",
      themeId: "canal",
    });
  });

  it("retains the known sender when the theme cannot be read", async () => {
    const { database, findFirst, execute } = fixture();
    execute.mockRejectedValue(new Error("theme unavailable"));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const known = { name: "Library Club", logoUrl: null };
      expect(await getEmailBrand(database, "library", known)).toEqual(known);
      expect(findFirst).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalled();
    } finally {
      warn.mockRestore();
    }
  });
});
