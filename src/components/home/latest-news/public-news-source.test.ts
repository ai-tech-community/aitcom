import { describe, expect, it } from "vitest";
import { publicNewsSource } from "./public-news-source";

describe("publicNewsSource", () => {
  it("prefers a loaded outlet name and preserves source names on editorial links", () => {
    expect(
      publicNewsSource({
        href: "https://www.example.org/article",
        source: "Example Journal",
      }),
    ).toBe("Example Journal");
    expect(
      publicNewsSource({
        href: "/news/stories/example",
        source: "Editorial desk",
      }),
    ).toBe("Editorial desk");
    expect(
      publicNewsSource({
        href: "http://dispatch.localhost:3191/article",
        source: "Community Dispatch",
      }),
    ).toBe("Community Dispatch");
  });

  it.each([null, "", "www.example.org", "example.org:8443"])(
    "uses the public hostname without www or port for raw source %s",
    (source) => {
      expect(
        publicNewsSource({
          href: "https://www.example.org:8443/article",
          source,
        }),
      ).toBe("example.org");
    },
  );

  it.each([
    "localhost",
    "community-dispatch.localhost",
    "feed.test",
    "feed.local",
    "127.0.0.1",
    "www.localhost.",
  ])(
    "hides the developer hostname %s with or without a preformatted label",
    (host) => {
      const href = `http://${host}:3191/article`;
      expect(publicNewsSource({ href, source: host })).toBeNull();
      expect(publicNewsSource({ href, source: null })).toBeNull();
    },
  );

  it("leaves missing sources blank for internal or malformed links", () => {
    expect(
      publicNewsSource({ href: "/news/stories/example", source: null }),
    ).toBeNull();
    expect(publicNewsSource({ href: "invalid URL", source: null })).toBeNull();
  });
});
