import { describe, expect, it } from "vitest";
import { projectMedia } from "./portfolio-media";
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
  it("recognizes video project links on existing image-only portfolios", () => {
    expect(
      projectMedia({
        images: [],
        videos: [],
        link: "https://youtu.be/abcdefghijk",
      }),
    ).toMatchObject([
      {
        kind: "embed",
        src: "https://www.youtube-nocookie.com/embed/abcdefghijk",
      },
    ]);
    expect(
      projectMedia({
        images: [],
        videos: [],
        link: "https://example.com/project",
      }),
    ).toEqual([]);
  });
  it("rejects unsupported players and bounds the video list", () => {
    for (const videos of [
      ["https://example.org/embed/123"],
      ["javascript:alert(1)"],
      Array<string>(5).fill("https://vimeo.com/123"),
    ]) {
      expect(portfolioInput.safeParse({ ...piece, videos }).success).toBe(
        false,
      );
    }
  });
});
