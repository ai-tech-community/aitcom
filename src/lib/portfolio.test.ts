import { describe, expect, it } from "vitest";
import { portfolioInput } from "./portfolio";

const piece = {
  title: " Print series ",
  description: "I designed the prints.",
  images: [],
  link: null,
  available: false,
  featured: false,
};
describe("portfolio input", () => {
  it("accepts a text-only contribution and trims the title", () => {
    expect(portfolioInput.parse(piece).title).toBe("Print series");
  });
  it("accepts a shared upload and a project link", () => {
    expect(
      portfolioInput.safeParse({
        ...piece,
        images: ["/api/media/file/print.webp"],
        link: "https://example.org/prints",
      }).success,
    ).toBe(true);
  });
  it("rejects executable links, excess photos and blank descriptions", () => {
    for (const change of [
      { link: "javascript:alert(1)" },
      { images: Array<string>(5).fill("https://example.org/photo.jpg") },
      { description: " " },
    ]) {
      expect(portfolioInput.safeParse({ ...piece, ...change }).success).toBe(
        false,
      );
    }
  });
});
