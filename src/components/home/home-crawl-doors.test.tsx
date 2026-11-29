import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

vi.mock("@/i18n/navigation", () => ({
  usePathname: () => "/",
  useRouter: () => ({ replace: vi.fn() }),
  Link: ({
    href,
    children,
    ...p
  }: {
    href: string;
    children: React.ReactNode;
  }) => (
    <a href={href} {...p}>
      {children}
    </a>
  ),
}));

import en from "../../../messages/en.json";
import nl from "../../../messages/nl.json";
import { AWESOME_AI_OSS_PATH } from "@/lib/investigations/awesome-ai-oss";
import { GUIDE_PATHS, JOIN_PATH } from "@/lib/seo-guides";
import { HOME_CRAWL_DOORS, HomeCrawlDoors } from "./home-crawl-doors";
import { LandingPage } from "./landing/landing-page";

const BANNED = [
  /product hunt/i,
  /member count/i,
  /register for the summit/i,
  /register for (?:the )?world summit/i,
];

const DENIALS =
  /does not register you for World Summit|registreert je niet voor World Summit/gi;

function tFrom(messages: typeof en.hubDoors) {
  return (key: string) => messages[key as keyof typeof messages];
}

describe("homepage crawl doors", () => {
  it("hard-links join, the three live guides, and Awesome AI OSS", () => {
    render(<HomeCrawlDoors t={tFrom(en.hubDoors)} />);

    expect(HOME_CRAWL_DOORS.map((door) => door.href)).toEqual([
      JOIN_PATH,
      GUIDE_PATHS.registerAgentMcp,
      GUIDE_PATHS.mcpRegistryVsHub,
      GUIDE_PATHS.agentReadyCommunity,
      AWESOME_AI_OSS_PATH,
    ]);

    const hrefs = screen
      .getAllByRole("link")
      .map((node) => node.getAttribute("href"));
    expect(hrefs).toEqual([
      "/join",
      "/guides/register-agent-mcp",
      "/guides/mcp-registry-vs-community-hub",
      "/guides/agent-ready-community",
      "/investigations/awesome-ai-oss",
    ]);
    expect(screen.getByText(en.hubDoors.joinLabel)).toBeInTheDocument();
    expect(screen.getByText(en.hubDoors.registerLabel)).toBeInTheDocument();
    expect(screen.getByText(en.hubDoors.registryLabel)).toBeInTheDocument();
    expect(screen.getByText(en.hubDoors.agentReadyLabel)).toBeInTheDocument();
    expect(screen.getByText(en.hubDoors.awesomeLabel)).toBeInTheDocument();
  });

  it.each([false, true])(
    "renders crawl doors in the new landing (signed in: %s)",
    (signedIn) => {
      render(
        <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
          <LandingPage
            signedIn={signedIn}
            featuredCommunities={[]}
            upcomingEvents={[]}
            recentEvents={[]}
            sponsors={[]}
            counts={{
              communities: 0,
              profiles: 0,
              events: 0,
              workshops: 0,
              hackathons: 0,
              sponsors: 0,
            }}
            board={{
              kind: "empty",
              label: "Next up",
              message: "Being planned",
            }}
            boardLink={{ href: "/events", label: "All events" }}
          />
        </NextIntlClientProvider>,
      );
      const guides = within(
        screen.getByRole("navigation", {
          name: en.redesign.landing.story.guides,
        }),
      );
      for (const { href, labelKey, descKey } of HOME_CRAWL_DOORS) {
        if (signedIn && href === JOIN_PATH) {
          expect(
            screen.queryByRole("link", { name: en.hubDoors[labelKey] }),
          ).toBeNull();
        } else {
          const link = guides.getByRole("link", {
            name: en.hubDoors[labelKey],
          });
          expect(link).toHaveAttribute("href", href);
          expect(within(link).getByText(en.hubDoors[descKey])).toBeVisible();
        }
      }
    },
  );

  it("renders for guests (and crawlers)", () => {
    render(<HomeCrawlDoors t={tFrom(en.hubDoors)} signedIn={false} />);
    // The shared house kicker: "/ " is decorative, CSS upper-cases the label.
    const heading = screen.getByRole("heading", {
      level: 2,
      name: "Start here",
    });
    expect(heading).toHaveAttribute("data-slot", "section-label");
    expect(
      screen.getByRole("region", { name: "Start here" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link")).toHaveLength(HOME_CRAWL_DOORS.length);
  });

  it("renders nothing for a signed-in member", () => {
    const { container } = render(
      <HomeCrawlDoors t={tFrom(en.hubDoors)} signedIn />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("uses plain words, not protocol jargon, in EN and NL", () => {
    for (const messages of [en.hubDoors, nl.hubDoors]) {
      const blob = Object.values(messages).join("\n");
      expect(blob).not.toMatch(/\bMCP\b|\bHub\b|agent-ready|registry|OSS/i);
    }
  });

  it("does not invent member counts or summit registration", () => {
    const { container } = render(<HomeCrawlDoors t={tFrom(en.hubDoors)} />);
    const text = (container.textContent ?? "").replace(DENIALS, "");
    for (const pattern of BANNED) {
      expect(text).not.toMatch(pattern);
    }
  });
});

describe("homepage crawl door i18n", () => {
  it("has matching EN and NL keys with real short copy", () => {
    const enKeys = Object.keys(en.hubDoors).sort();
    const nlKeys = Object.keys(nl.hubDoors).sort();
    expect(nlKeys).toEqual(enKeys);

    for (const messages of [en.hubDoors, nl.hubDoors]) {
      expect(messages.kicker.trim().length).toBeGreaterThan(0);
      expect(messages.joinLabel.trim().length).toBeGreaterThan(0);
      expect(messages.registerLabel.trim().length).toBeGreaterThan(0);
      expect(messages.registryLabel.trim().length).toBeGreaterThan(0);
      expect(messages.agentReadyLabel.trim().length).toBeGreaterThan(0);
      expect(messages.awesomeLabel.trim().length).toBeGreaterThan(0);
      const blob = Object.values(messages).join("\n").replace(DENIALS, "");
      for (const pattern of BANNED) {
        expect(blob).not.toMatch(pattern);
      }
    }
  });
});
