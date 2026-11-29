import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import en from "../../../../messages/en.json";
import fr from "../../../../messages/fr.json";
import nl from "../../../../messages/nl.json";
import { HomeSections, type HomeSectionsProps } from "../home-sections";
import { LandingPage } from "./landing-page";

vi.mock("@/i18n/navigation", () => ({
  Link: "a",
  usePathname: () => "/",
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("../town-square/home-hero-plaza", () => ({
  HomeHeroPlaza: ({
    boardLink,
  }: {
    boardLink: { href: string; label: string };
  }) => <a href={boardLink.href}>{boardLink.label}</a>,
}));

const now = new Date("2026-11-29T10:00:00Z");
const event = {
  id: 1,
  slug: "open-bench",
  title: "Open bench",
  type: "workshop",
  date: "2026-12-12T00:00:00Z",
  startTime: "14:00",
  timezone: "Europe/Amsterdam",
  city: "Amsterdam",
  host: "Workbench Notes",
} as const;
const community = { name: "Workbench Notes", slug: "workbench-notes" };
const publisher = {
  name: "Workbench Publishers",
  slug: "workbench-publishers",
};
const publication = {
  id: 1,
  name: "Workbench Journal",
  slug: "journal",
  logoUrl: null,
};
const content: HomeSectionsProps = {
  featuredCommunities: [
    {
      ...community,
      id: "workbench",
      description: "Notes from the workbench.",
      logoUrl: null,
      memberCount: null,
      isListedInDirectory: true,
    },
  ],
  upcomingEvents: [event],
  recentEvents: [
    {
      ...event,
      id: 2,
      slug: "past-event",
      title: "Past bench",
      date: "2026-11-17T00:00:00Z",
    },
  ],
  latestNews: [
    {
      id: "story",
      kind: "story",
      title: "A story",
      summary: "A summary",
      href: "/news/stories/a-story",
      source: null,
      date: "2026-11-22T11:00:00Z",
      englishFallback: true,
    },
    {
      id: "news",
      kind: "news",
      title: "A headline",
      summary: "A summary",
      href: "https://example.test/news",
      source: "Example",
      date: "2026-11-22T10:00:00Z",
      englishFallback: false,
    },
  ],
  magazines: [
    {
      ...publication,
      description: null,
      topics: [],
      staffHidden: false,
      community: publisher,
      latest: {
        id: 10,
        number: 2,
        title: "Building together",
        slug: "building-together",
        coverImageUrl: null,
        publishedAt: "2026-11-22T12:00:00Z",
        status: "published",
        visibility: "public",
        effectiveVisibility: "public",
        outsiderReach: "full",
        magazine: publication,
        community: publisher,
      },
    },
  ],
  sponsors: [
    {
      id: 1,
      name: "Workshop sponsor",
      href: "https://example.test/sponsor",
      logoUrl: null,
    },
  ],
  now,
};
const counts = {
  communities: 6,
  profiles: 20,
  events: 11,
  workshops: 4,
  hackathons: 2,
  sponsors: 1,
};
const board = {
  kind: "event",
  label: "Next up",
  title: event.title,
  when: "Sat 12 Dec · 14:00 CET",
} as const;
const boardLink = {
  href: "/events/open-bench",
  label: "Next up: Open bench, Sat 12 Dec · 14:00 CET",
};
const messages = { en, fr, nl };

function renderLanding(
  props: Partial<React.ComponentProps<typeof LandingPage>> = {},
  locale: keyof typeof messages = "en",
) {
  return render(
    <NextIntlClientProvider
      locale={locale}
      messages={messages[locale]}
      timeZone="Europe/Amsterdam"
    >
      <LandingPage
        {...content}
        counts={counts}
        board={board}
        boardLink={boardLink}
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

function hrefs(element: HTMLElement) {
  return within(element)
    .getAllByRole("link")
    .map((link) => link.getAttribute("href"));
}

describe("redesigned landing", () => {
  it.each([false, true])(
    "keeps every legacy landing entry route, signed in: %s",
    (signedIn) => {
      vi.stubGlobal(
        "matchMedia",
        vi.fn(() => ({
          matches: true,
          addEventListener: vi.fn(),
          removeEventListener: vi.fn(),
        })),
      );
      try {
        const previous = render(
          <NextIntlClientProvider
            locale="en"
            messages={en}
            timeZone="Europe/Amsterdam"
          >
            <HomeSections {...content} signedIn={signedIn} />
          </NextIntlClientProvider>,
        );
        const expected = hrefs(previous.container);
        previous.unmount();
        const current = renderLanding({ signedIn });
        expect(hrefs(current.container)).toEqual(
          expect.arrayContaining(expected),
        );
        expect(hrefs(current.container).includes("/join")).toBe(!signedIn);
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );

  it("links straight to the directory when no featured communities overflow", () => {
    renderLanding();
    const rail = within(
      screen.getByRole("navigation", {
        name: en.redesign.landing.previewCommunities,
      }),
    );
    expect(
      rail.getByRole("link", { name: en.redesign.landing.explore }),
    ).toHaveAttribute("href", "/communities");
    expect(
      rail.queryByRole("button", { name: en.redesign.landing.previewMore }),
    ).toBeNull();
  });

  it("keeps the member preview, editorial lead and private member-count behavior", () => {
    renderLanding();
    const preview = within(
      screen.getByRole("region", { name: en.redesign.landing.product.title }),
    );
    const hero = within(document.querySelector("#landing-preview-community")!);
    expect(
      hero.getByRole("link", { name: /^Workbench Notes/ }),
    ).toHaveAttribute("href", "/communities/workbench-notes");
    expect(hero.queryByText(/\d+ members/)).toBeNull();
    expect(preview.queryByRole("link", { name: /Open bench/ })).toBeNull();
    expect(
      preview.getByRole("heading", { name: en.redesign.landing.previewSpaces }),
    ).toBeVisible();
    expect(
      preview.queryByRole("link", { name: /Building together/ }),
    ).toBeNull();
    const news = within(
      screen.getByRole("region", { name: en.redesign.landing.news.title }),
    );
    expect(news.getByRole("link", { name: "A story" })).toHaveAttribute(
      "href",
      "/news/stories/a-story",
    );
    expect(news.getByText("A summary")).toHaveClass("line-clamp-4");
    expect(
      news.getByRole("link", { name: en.homeNews.allStories }),
    ).toHaveAttribute("href", "/news/stories");
    expect(
      news.getByRole("link", { name: en.homeNews.allNews }),
    ).toHaveAttribute("href", "/news");
    expect(news.queryByRole("link", { name: "A headline" })).toBeNull();
    expect(screen.getAllByRole("link", { name: "A story" })).toHaveLength(1);
    const eventSection = screen.getByRole("region", {
      name: en.redesign.landing.events.title,
    });
    expect(
      within(eventSection).getByRole("region", {
        name: en.redesign.landing.events.recent,
      }),
    ).toHaveTextContent("Past bench");
    const shelf = within(
      screen.getByRole("region", {
        name: en.redesign.landing.magazines.title,
      }),
    );
    const issue = shelf.getByRole("link", { name: /Building together/ });
    expect(issue).toHaveAttribute(
      "href",
      "/magazines/journal/building-together",
    );
    expect(
      issue.querySelector('[data-slot="typographic-issue-cover"]'),
    ).toHaveTextContent(/Workbench Journal.*Building together.*Issue 02/);
    expect(
      issue.querySelector('[data-slot="issue-pattern"]'),
    ).toBeInTheDocument();
    expect(shelf.getByText(publisher.name)).toBeVisible();
    expect(screen.queryByTestId("landing-hero-counts")).toBeNull();
    expect(screen.getByText("6 communities on AIT")).toBeVisible();
    expect(preview.getByRole("link", { name: en.nav.forum })).toHaveAttribute(
      "href",
      "/forum",
    );
    const proof = screen.getByTestId("home-stats");
    expect(
      within(proof)
        .getAllByRole("term")
        .map((term) => term.textContent),
    ).toEqual(["Communities", "Public profiles", "Events"]);
    expect(
      Array.from(
        proof.querySelectorAll("[data-stat]"),
        (item) => item.textContent,
      ),
    ).toEqual(["6", "20", "11"]);
  });

  it("restores the round 3 event and news rows below the featured community", () => {
    renderLanding();
    const hero = screen.getByRole("region", {
      name: en.redesign.landing.title,
    });
    const preview = within(hero);
    const communityLink = preview.getByRole("link", {
      name: /^Workbench Notes.*Notes from/,
    });
    const next = preview.getByRole("link", {
      name: /Open bench.*Amsterdam.*12 Dec.*14:00 CET.*Next up.*Workshop/i,
    });
    const latest = preview.getByRole("link", { name: "A headline" });
    expect(communityLink.compareDocumentPosition(next)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(next.compareDocumentPosition(latest)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(
      preview.getByText(en.redesign.landing.previewActivity),
    ).toHaveTextContent(`/ ${en.redesign.landing.previewActivity}`);
    expect(
      preview.getByText(en.redesign.landing.previewLatest),
    ).toHaveTextContent(`/ ${en.redesign.landing.previewLatest}`);
    expect(next).toHaveAttribute("href", boardLink.href);
    expect(latest).toHaveAttribute("href", "https://example.test/news");
    expect(
      preview.getByRole("link", { name: /Forum.*People \+ AI agents/ }),
    ).toHaveAttribute("href", "/forum");
    expect(
      hero.querySelector('[data-slot="landing-community-cover"]'),
    ).toBeNull();
  });

  it("links the latest story from the hero even when there is only one headline", () => {
    renderLanding({ latestNews: content.latestNews?.slice(0, 1) });
    const hero = within(
      screen.getByRole("region", {
        name: en.redesign.landing.title,
      }),
    );
    expect(hero.getByRole("link", { name: "A story" })).toHaveAttribute(
      "href",
      "/news/stories/a-story",
    );
  });

  it("omits the count strip when fewer than two counts reach five", () => {
    renderLanding({
      counts: {
        communities: 5,
        profiles: 4,
        events: 4,
        workshops: 0,
        hackathons: 0,
        sponsors: 0,
      },
    });
    expect(screen.queryByTestId("home-stats")).toBeNull();
    expect(screen.queryByTestId("landing-hero-counts")).toBeNull();
    expect(screen.queryByText("5 communities on AIT")).toBeNull();
    expect(screen.getByText(en.redesign.landing.proof.selfHost)).toBeVisible();
  });

  it.each([null, 0, 52])(
    "uses the selected community and real Hub routes with member count %s",
    (memberCount) => {
      const main = content.featuredCommunities[0]!;
      renderLanding({
        featuredCommunities: [
          { ...main, memberCount: 60 },
          {
            ...main,
            id: "repair-club",
            slug: "repair-club",
            name: "Repair Club",
            description: "Fix tools together.",
            memberCount,
          },
        ],
      });
      const preview = screen.getByRole("region", {
        name: en.redesign.landing.product.title,
      });
      const product = within(preview);
      const sidebar = within(
        product.getByRole("navigation", {
          name: en.redesign.landing.product.sidebar,
        }),
      );
      expect(
        sidebar.getByRole("link", { name: "Repair Club" }),
      ).toHaveAttribute("href", "/communities/repair-club");
      expect(sidebar.getByText("Fix tools together.")).toBeVisible();
      expect(screen.getAllByRole("link", { name: "Repair Club" })).toHaveLength(
        1,
      );
      for (const [label, description] of [
        ["forum", en.nav.descriptions.forum],
        ["events", en.redesign.landing.product.eventsDescription],
        ["magazines", en.nav.descriptions.magazines],
        ["news", en.nav.descriptions.news],
      ] as const) {
        const link = product.getByRole("link", { name: en.nav[label] });
        expect(link).toHaveAttribute("href", `/${label}`);
        expect(link).toHaveAccessibleDescription(description);
      }
      const strip = preview.querySelector(
        '[data-slot="landing-preview-members"]',
      );
      if (memberCount === null) {
        expect(strip).toBeNull();
      } else {
        expect(sidebar.getByText(`${memberCount} members`)).toBe(strip);
      }
    },
  );

  it("keeps the next event in the hero and sends other upcoming events to the program", () => {
    const hostedEvent = {
      ...event,
      id: 3,
      slug: "hosted-event",
      title: "Community workshop",
      date: "2026-12-15T00:00:00Z",
    };
    const listing = {
      ...event,
      id: 4,
      slug: "external-listing",
      title: "External listing",
      date: "2026-12-14T00:00:00Z",
      host: null,
    };
    renderLanding({ upcomingEvents: [event, listing, hostedEvent] });
    const preview = within(
      screen.getByRole("region", { name: en.redesign.landing.product.title }),
    );
    expect(
      preview.queryByRole("link", { name: /^Community workshop/ }),
    ).toBeNull();
    const events = within(
      screen.getByRole("region", { name: en.redesign.landing.events.title }),
    );
    expect(
      events.getByRole("link", { name: /^Community workshop/ }),
    ).toHaveAttribute("href", "/events/hosted-event");
    expect(
      events.getByRole("heading", { name: "Community workshop" }),
    ).toBeVisible();
    expect(
      events.getByRole("link", { name: /External listing/ }),
    ).toHaveAttribute("href", "/events/external-listing");
    expect(events.queryByRole("link", { name: /Open bench/ })).toBeNull();
    expect(
      screen.getByRole("link", { name: /Open bench.*Next up/i }),
    ).toHaveAttribute("href", boardLink.href);
  });

  it("builds a featured event from loaded media and keeps its canonical link", () => {
    const next = {
      ...event,
      id: 3,
      slug: "repair-night",
      title: "Repair night",
    };
    const secondary = {
      ...event,
      id: 4,
      slug: "make-night",
      title: "Make night",
    };
    const still = "/media/bench.png";
    renderLanding({
      upcomingEvents: [event, next, secondary],
      eventMedia: new Map([
        [next.id, { url: still, alt: "Tools on the bench" }],
        [secondary.id, { url: "/media/make.png", alt: "A worktable" }],
      ]),
    });
    const program = within(
      screen.getByRole("region", { name: en.redesign.landing.events.title }),
    );
    expect(
      program.getByRole("img", { name: "Tools on the bench" }),
    ).toHaveAttribute("src", still);
    expect(program.getByRole("img", { name: "A worktable" })).toHaveAttribute(
      "src",
      "/media/make.png",
    );
    expect(
      program.getByRole("link", { name: /^Repair night/ }),
    ).toHaveAttribute("href", "/events/repair-night");
    expect(
      program.getByRole("link", {
        name: /^Repair night.*Amsterdam.*View event.*14:00 CET.*Workshop/i,
      }),
    ).toHaveAttribute("href", "/events/repair-night");
  });

  it("features a recent event when there are no upcoming events", () => {
    const [recent] = content.recentEvents;
    renderLanding({
      upcomingEvents: [],
      eventMedia: new Map([
        [recent!.id, { url: "/media/past.png", alt: "The past gathering" }],
      ]),
    });
    const gatherings = within(
      screen.getByRole("region", { name: en.redesign.landing.events.recent }),
    );
    expect(
      gatherings.getByRole("img", { name: "The past gathering" }),
    ).toHaveAttribute("src", "/media/past.png");
    expect(
      gatherings.getByRole("link", { name: /Past bench/ }),
    ).toHaveAttribute("href", "/events/past-event");
  });

  it("uses the rail only for communities outside the identity and gallery", () => {
    const base = content.featuredCommunities[0]!;
    renderLanding({
      featuredCommunities: [
        { ...base, memberCount: 10 },
        { ...base, id: "duplicate", slug: "duplicate" },
        {
          ...base,
          id: "other",
          slug: "other",
          name: "Workbench Neighbours",
          memberCount: 9,
        },
        ...[1, 2, 3].map((n) => ({
          ...base,
          id: `club-${n}`,
          slug: `club-${n}`,
          name: `Club ${n}`,
          memberCount: n,
        })),
        { ...base, id: "four", slug: "club-4", name: "Club 4", memberCount: 4 },
      ],
    });
    const shortcuts = within(
      screen.getByRole("navigation", {
        name: en.redesign.landing.previewCommunities,
      }),
    );
    expect(shortcuts.queryByRole("link", { name: base.name })).toBeNull();
    const neighbour = shortcuts.getByRole("link", {
      name: "Workbench Neighbours",
    });
    expect(neighbour).toHaveAttribute("href", "/communities/other");
    expect(neighbour).not.toHaveTextContent(/^WN$/);
    expect(
      screen.getByRole("link", { name: /^Workbench Notes/ }),
    ).toHaveAttribute("href", "/communities/workbench-notes");
  });

  it("opens the original square on demand from the Connect group and keeps its notice destination", () => {
    renderLanding();
    const footer = within(screen.getByRole("contentinfo"));
    const connectSummary = footer.getByText(en.footer.connect, {
      selector: "summary",
    });
    const connectColumn = connectSummary.closest("details")!;
    fireEvent.click(connectSummary);
    expect(connectColumn).toHaveAttribute("open");
    const connect = within(connectColumn);
    const trigger = connect.getByRole("button", {
      name: en.redesign.landing.terminal,
    });
    expect(trigger.querySelector("svg")).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.click(trigger);
    const terminal = screen.getByRole("dialog", {
      name: en.redesign.landing.terminal,
    });
    expect(terminal).toContainElement(
      within(terminal).getByText(en.redesign.landing.shortcuts.title),
    );
    expect(
      within(terminal).getByRole("region", {
        name: en.redesign.landing.terminalStats,
      }),
    ).toHaveTextContent("Sponsors:1");
    const summary = within(terminal).getByText(en.redesign.landing.townSquare);
    const details = summary.closest("details")!;
    expect(within(details).queryByRole("link")).toBeNull();
    details.open = true;
    fireEvent(details, new Event("toggle"));
    expect(
      within(details).getByRole("link", { name: boardLink.label }),
    ).toHaveAttribute("href", boardLink.href);
    fireEvent.click(
      within(terminal).getByRole("button", { name: en.common.close }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the editorial gallery to three distinct communities and exposes the original details in More", () => {
    const base = content.featuredCommunities[0]!;
    const rows = [
      { ...base, memberCount: 12, name: "Workbench Notes" },
      {
        ...base,
        id: "2",
        slug: "neighbours",
        memberCount: 8,
        name: "Workbench Neighbours",
      },
      {
        ...base,
        id: "3",
        slug: "garden",
        memberCount: 3,
        name: "Community Garden",
        logoUrl: "/garden.png",
      },
      {
        ...base,
        id: "4",
        slug: "club",
        memberCount: 4,
        name: "Repair Club",
        description: "Repairs together.",
      },
      {
        ...base,
        id: "5",
        slug: "drafts",
        memberCount: 30,
        name: "Drafts 1794",
      },
      {
        ...base,
        id: "6",
        slug: "garden-copy",
        memberCount: 2,
        name: "Other Garden",
        logoUrl: "/garden.png",
      },
      {
        ...base,
        id: "7",
        slug: "open-bench",
        name: "Open Bench",
        memberCount: 3,
      },
    ];
    renderLanding({ featuredCommunities: rows });
    const gallery = within(
      screen.getByRole("region", {
        name: en.redesign.landing.communities.title,
      }),
    );
    expect(hrefs(gallery.getByRole("list"))).toEqual([
      "/communities/neighbours",
      "/communities/club",
      "/communities/open-bench",
    ]);
    expect(
      gallery.getByRole("link", { name: "See all 6 communities" }),
    ).toHaveAttribute("href", "/communities");
    const covers = '[data-slot="landing-community-cover"]';
    const textCard = gallery.getByRole("link", { name: /^Repair Club/ });
    expect(
      textCard.querySelector('[data-slot="avatar-fallback"]'),
    ).toHaveTextContent("RC");
    expect(textCard).toHaveTextContent("Repairs together.");
    expect(within(textCard).getAllByText("Repair Club")).toHaveLength(1);
    expect(within(textCard).getAllByText("4 members")).toHaveLength(1);

    const closing = screen.getByRole("region", {
      name: en.redesign.landing.closing.title,
    });
    expect(closing.querySelector(covers)).toBeNull();
    expect(
      within(closing).getByRole("link", { name: en.redesign.landing.start }),
    ).toHaveAttribute("href", "/communities?create=1");
    const rail = within(
      screen.getByRole("navigation", {
        name: en.redesign.landing.previewCommunities,
      }),
    );
    expect(rail.queryByRole("link", { name: "Repair Club" })).toBeNull();
    const more = rail.getByRole("button", {
      name: en.redesign.landing.previewMore,
    });
    fireEvent.click(more);
    const overflow = within(
      screen.getByRole("dialog", { name: en.redesign.landing.previewMore }),
    );
    expect(overflow.queryByRole("link", { name: /Repair Club/ })).toBeNull();
    expect(overflow.getByRole("link", { name: /Drafts 1794/ })).toHaveAttribute(
      "href",
      "/communities/drafts",
    );
    expect(
      overflow.getByRole("link", { name: /Other Garden/ }),
    ).toHaveAttribute("href", "/communities/garden-copy");
  });

  it("keeps draft-like entries reachable without using them to fill the gallery", () => {
    const base = content.featuredCommunities[0]!;
    renderLanding({
      featuredCommunities: [
        base,
        { ...base, id: "drafts", slug: "drafts", name: "Drafts 1794" },
      ],
    });
    const gallery = within(
      screen.getByRole("region", {
        name: en.redesign.landing.communities.title,
      }),
    );
    expect(gallery.queryByRole("link", { name: /Drafts 1794/ })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: en.redesign.landing.previewMore }),
    );
    expect(
      within(
        screen.getByRole("dialog", { name: en.redesign.landing.previewMore }),
      ).getByRole("link", { name: /Drafts 1794/ }),
    ).toHaveAttribute("href", "/communities/drafts");
  });

  it.each([null, "/hub-logo.png"])(
    "uses the AIT wordmark only when the Hub lacks a supplied logo (%s)",
    (logoUrl) => {
      const base = content.featuredCommunities[0]!;
      renderLanding({
        featuredCommunities: [
          { ...base, logoUrl: "/workbench.png", memberCount: 100 },
          {
            ...base,
            id: "repair",
            slug: "repair",
            name: "Repair Club",
            logoUrl: "/repair.png",
            memberCount: 90,
          },
          { ...base, id: "hub", slug: "ait", name: "AIT Community", logoUrl },
        ],
      });
      const card = screen.getByRole("link", { name: /^AIT Community/ });
      expect(card).toHaveAttribute("href", "/communities/ait");
      const mark = card.querySelector('[data-slot="avatar-fallback"]')!;
      const wordmark = mark.querySelector('svg[aria-label="AIT."]');
      if (logoUrl) {
        expect(wordmark).toBeNull();
        expect(mark).toHaveTextContent("AC");
      } else {
        expect(wordmark).toBeInTheDocument();
        expect(mark).not.toHaveTextContent("AC");
        expect(mark.closest('[aria-hidden="true"]')).toBeInTheDocument();
      }
    },
  );

  it("shows each closing community's name and count even when it has a logo", () => {
    const base = content.featuredCommunities[0]!;
    renderLanding({
      featuredCommunities: Array.from({ length: 12 }, (_, i) => ({
        ...base,
        id: String(i),
        slug: `club-${i}`,
        name: `Club ${i}`,
        logoUrl: `/club-${i}.png`,
        memberCount: 61 - i,
      })),
    });
    const closing = within(
      screen.getByRole("region", { name: en.redesign.landing.closing.title }),
    );
    const covers = within(
      closing
        .getAllByRole("list")
        .find((list) =>
          list.querySelector('[data-slot="landing-community-cover"]'),
        )!,
    );
    expect(covers.getAllByRole("listitem")).toHaveLength(3);
    expect(covers.getByText("Club 11")).toBeVisible();
    expect(covers.getByText("50 members")).toBeVisible();
    expect(covers.queryByRole("link")).toBeNull();
  });

  it("does not repeat preview or program events in recent gatherings", () => {
    const other = {
      ...event,
      id: 3,
      slug: "repair-night",
      title: "Repair night",
    };
    renderLanding({
      upcomingEvents: [event, other],
      recentEvents: [event, { ...other, id: 33 }, ...content.recentEvents],
    });
    const recent = within(
      screen.getByRole("region", { name: en.redesign.landing.events.recent }),
    );
    expect(recent.getByRole("link", { name: /Past bench/ })).toHaveAttribute(
      "href",
      "/events/past-event",
    );
    expect(
      recent.queryByRole("link", { name: /Open bench|Repair night/ }),
    ).toBeNull();
  });

  it("keeps usable browse links when discovery is empty", () => {
    renderLanding({
      featuredCommunities: [],
      upcomingEvents: [],
      recentEvents: [],
      latestNews: [],
      magazines: [],
      sponsors: [],
      board: {
        kind: "empty",
        label: en.hero.board.label,
        message: en.hero.board.empty,
      },
      boardLink: { href: "/events", label: en.hero.board.empty },
    });
    expect(
      screen.getAllByText(en.redesign.landing.communities.empty),
    ).toHaveLength(2);
    expect(screen.getByText(en.events.noEvents)).toBeInTheDocument();
    const hero = within(
      screen.getByRole("region", { name: en.redesign.landing.title }),
    );
    expect(
      hero.getByRole("link", { name: new RegExp(en.events.viewAll) }),
    ).toHaveAttribute("href", "/events");
    expect(
      hero.getByRole("link", { name: /Forum.*People \+ AI agents/ }),
    ).toHaveAttribute("href", "/forum");
    expect(
      screen.getByText(en.redesign.landing.magazines.empty),
    ).toBeInTheDocument();
    expect(
      screen.getByText(en.redesign.landing.news.empty),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: en.homeDiscovery.allMagazines }),
    ).toHaveAttribute("href", "/magazines");
    expect(
      screen.getByRole("link", { name: en.homeNews.allStories }),
    ).toHaveAttribute("href", "/news/stories");
  });

  it.each(["en", "nl", "fr"] as const)(
    "shows the free and open-source promise and the same create, source and contribution routes in %s",
    (locale) => {
      renderLanding({}, locale);
      const copy = messages[locale].redesign.landing;
      const proof = within(
        screen.getByRole("region", { name: copy.proof.label }),
      );
      expect(
        within(proof.getByRole("list", { name: copy.proof.label }))
          .getAllByRole("listitem")
          .map((item) => item.textContent),
      ).toEqual([
        copy.proofLicense,
        copy.proof.selfHost,
        copy.proofLanguages,
        copy.proof.mcp,
      ]);
      expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
        copy.title,
      );
      expect(screen.getByRole("heading", { level: 1 })).not.toHaveTextContent(
        copy.promise,
      );
      expect(screen.getByText(copy.promise)).toBeVisible();
      expect(
        screen.getByRole("link", { name: copy.proofSource }),
      ).toHaveAttribute("href", "https://github.com/ai-tech-community");
      const footer = screen.getByRole("contentinfo");
      const guideColumn = footer
        .querySelector("#footer-guides")!
        .closest("details")!;
      fireEvent.click(guideColumn.querySelector("summary")!);
      expect(guideColumn).toHaveAttribute("open");
      const guides = within(guideColumn);
      const story = within(
        screen.getByRole("region", { name: copy.story.title }),
      );
      const startHere = within(
        story.getByRole("navigation", { name: copy.story.guides }),
      );
      expect(
        startHere.getByRole("link", {
          name: messages[locale].hubDoors.joinLabel,
        }),
      ).toHaveAttribute("href", "/join");
      expect(screen.getByText(copy.closing.terms)).toBeVisible();
      expect(
        startHere.getByRole("link", {
          name: messages[locale].hubDoors.registerLabel,
        }),
      ).toHaveAttribute("href", "/guides/register-agent-mcp");
      expect(guides.getAllByRole("link")).toHaveLength(2);
      for (const link of screen.getAllByRole("link", { name: copy.start })) {
        expect(link).toHaveAttribute("href", "/communities?create=1");
        expect(link).toHaveAttribute("data-variant", "default");
      }
      expect(
        guides.getByRole("link", { name: copy.footer.selfHost }),
      ).toHaveAttribute(
        "href",
        "https://github.com/ai-tech-community/aitcom#option-a--docker-recommended",
      );
      expect(
        guides.getByRole("link", { name: copy.footer.contribute }),
      ).toHaveAttribute(
        "href",
        "https://github.com/ai-tech-community/aitcom/blob/main/CONTRIBUTING.md",
      );
    },
  );
});
