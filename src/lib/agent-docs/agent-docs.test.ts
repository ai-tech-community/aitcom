// @vitest-environment node
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next-intl/middleware", () => ({
  default: () => () =>
    new Response(null, { headers: { Link: '</nl>; rel="alternate"' } }),
}));

import { GET as getSkillsIndex } from "@/app/.well-known/agent-skills/index.json/route";
import { GET as getAiCatalog } from "@/app/.well-known/ai-catalog.json/route";
import { GET as getArd } from "@/app/.well-known/ard.json/route";
import { GET as getMarkdown } from "@/app/api/markdown/[...page]/route";
import { GET as getAuth } from "@/app/auth.md/route";
import { GET as getLlms } from "@/app/llms.txt/route";
import { GET as getSkill } from "@/app/skill.md/route";
import { appPathFromGuideHref } from "@/lib/seo-guides";
import middleware from "@/middleware";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import nl from "../../../messages/nl.json";

import { agentDocument, renderLlmsTxt } from "./documents";
import { prefersMarkdown } from "./negotiation";
import {
  MARKDOWN_PAGES,
  markdownPageFor,
  type MarkdownPagePath,
} from "./paths";

const ORIGIN = "https://www.aitcommunity.org";
const paths = Object.keys(MARKDOWN_PAGES) as MarkdownPagePath[];

const request = (path: string, accept?: string) =>
  middleware(
    new NextRequest(`${ORIGIN}${path}`, accept ? { headers: { accept } } : {}),
  );

describe("prefersMarkdown", () => {
  it.each([
    ["text/markdown", true],
    ["text/markdown, text/html;q=0.9", true],
    ["text/html, text/markdown;q=0.5", false],
    ["text/markdown;q=0", false],
    ["text/html,application/xhtml+xml,*/*;q=0.8", false],
    ["*/*", false],
    [null, false],
  ])("%s is %s", (accept, expected) => {
    expect(prefersMarkdown(accept)).toBe(expected);
  });
});

describe("middleware", () => {
  it.each([
    ["/en", "/api/markdown/en"],
    ["/nl/about", "/api/markdown/nl/about"],
  ])("rewrites %s to its markdown", (path, target) => {
    const response = request(path, "text/markdown");
    expect(response.headers.get("x-middleware-rewrite")).toBe(
      `${ORIGIN}${target}`,
    );
  });

  it.each(["/en/events", "/nl", "/en/constructor", "/en/communities/secret"])(
    "leaves %s, which has no twin, as HTML",
    (path) => {
      const response = request(path, "text/markdown");
      expect(response.headers.get("x-middleware-rewrite")).toBeNull();
    },
  );

  it("keeps a guest's dashboard request on the sign-in redirect", () => {
    const response = request("/en/dashboard", "text/markdown");
    expect(response.headers.get("location")).toContain("/en/auth/signin");
  });

  it("advertises discovery links without dropping the language links", () => {
    const link = request("/en/about", "text/html").headers.get("link");
    expect(link).toContain('</nl>; rel="alternate"');
    expect(link).toContain('</llms.txt>; rel="describedby"');
    expect(link).toContain('</sitemap.xml>; rel="sitemap"');
    expect(link).toContain(
      '</en/about.md>; rel="alternate"; type="text/markdown"',
    );
  });

  it("does not advertise a twin that does not exist", () => {
    expect(request("/en/events").headers.get("link")).not.toContain(
      "text/markdown",
    );
  });
});

describe("markdown pages", () => {
  const all = paths.flatMap((path) =>
    MARKDOWN_PAGES[path].map((locale) => [locale, path] as const),
  );

  it.each(all)("serves %s %s", async (locale, path) => {
    const page = [locale, ...path.split("/").filter(Boolean)];
    const response = await getMarkdown(new Request(ORIGIN), {
      params: Promise.resolve({ page }),
    });
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/markdown");
    expect(response.headers.get("vary")).toContain("Accept");
    const text = await response.text();
    expect(text).toMatch(/^---\ntitle: "/);
    expect(text).toContain(
      `\n# ${(await agentDocument({ locale, path })).title}\n`,
    );
  });

  it("answers 404 for an unknown page", async () => {
    const response = await getMarkdown(new Request(ORIGIN), {
      params: Promise.resolve({ page: ["en", "communities", "secret"] }),
    });
    expect(response.status).toBe(404);
  });

  it.each([
    ["en", en],
    ["nl", nl],
    ["fr", fr],
  ] as const)("uses the HTML guide titles in %s", async (locale, messages) => {
    const guides = [
      ["/guides/register-agent-mcp", messages.guidesRegisterAgentMcp],
      [
        "/guides/mcp-registry-vs-community-hub",
        messages.guidesMcpRegistryVsHub,
      ],
      ["/guides/agent-ready-community", messages.guidesAgentReadyCommunity],
    ] as const;
    for (const [path, copy] of guides) {
      expect(await agentDocument({ locale, path })).toMatchObject({
        title: copy.title,
        description: copy.metaDescription,
      });
    }
  });

  it.each(["about", "contact"] as const)(
    "gives /%s enough content in every language",
    async (page) => {
      for (const locale of MARKDOWN_PAGES[`/${page}`]) {
        const { body } = await agentDocument({ locale, path: `/${page}` });
        expect(body.length).toBeGreaterThan(500);
      }
    },
  );
});

describe("llms.txt", () => {
  it("is a markdown index with when-to-use guidance", async () => {
    const text = await (await getLlms()).text();
    expect(text).toMatch(/^# AIT Community\n\n> /);
    expect(text).toContain("## When to use this");
    expect(text.length).toBeLessThan(30_000);
  });

  it("links only to routes that exist", async () => {
    const links = [...(await renderLlmsTxt()).matchAll(/\]\((https:[^)]+)\)/g)]
      .map((match) => new URL(match[1]!))
      .filter((url) => url.origin === ORIGIN);
    expect(links.length).toBeGreaterThan(10);
    for (const { pathname } of links) {
      const twin = pathname.endsWith(".md")
        ? markdownPageFor(pathname.replace(/\.md$/, ""))
        : null;
      const root = join(process.cwd(), "src/app");
      const exists =
        twin !== null ||
        existsSync(join(root, pathname, "route.ts")) ||
        existsSync(
          join(root, pathname.replace(/^\/en/, "/[locale]"), "page.tsx"),
        );
      expect(exists, pathname).toBe(true);
    }
  });
});

describe("links on site pages", () => {
  it.each([
    ["https://www.aitcommunity.org/fr/communities", "/communities"],
    ["https://www.aitcommunity.org/en/privacy", "/privacy"],
    ["https://www.aitcommunity.org/agent.md", null],
    ["https://github.com/en/example", null],
  ])("%s opens %s", (href, expected) => {
    expect(appPathFromGuideHref(href)).toBe(expected);
  });
});

describe("discovery files", () => {
  it("publishes a skill digest that matches the served bytes", async () => {
    const bytes = Buffer.from(await getSkill().arrayBuffer());
    const index = (await getSkillsIndex().json()) as {
      skills: { name: string; url: string; digest: string }[];
    };
    expect(index.skills[0]).toMatchObject({
      name: "ait-community",
      url: `${ORIGIN}/skill.md`,
      digest: `sha256:${createHash("sha256").update(bytes).digest("hex")}`,
    });
    expect(bytes.toString()).toMatch(/^---\nname: ait-community\n/);
  });

  it("serves the same catalog at both paths", async () => {
    expect(await getArd().json()).toEqual(await getAiCatalog().json());
  });

  it("names the canonical URL of auth.md", () => {
    expect(getAuth().headers.get("link")).toBe(
      `<${ORIGIN}/auth.md>; rel="canonical"`,
    );
  });
});
