import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { twMerge } from "tailwind-merge";
import type { DirectoryItem } from "./community-signals";

const profile = vi.hoisted(() => ({
  read: vi.fn(),
}));
vi.mock("@/trpc/react", () => ({
  api: { communities: { getBySlug: { useQuery: profile.read } } },
}));
vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (k: string, vars?: Record<string, unknown>) =>
    vars ? `${k}:${JSON.stringify(vars)}` : k,
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    prefetch,
    ...p
  }: {
    href: string;
    prefetch?: boolean;
    children: React.ReactNode;
  }) => (
    <a href={href} data-prefetch={prefetch} {...p}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/communities/member-stack", () => ({
  MemberStackView: () => <div data-testid="stack" />,
}));

vi.mock("./join-action", () => ({
  JoinAction: (p: { slug: string; name: string; joinPolicy: string }) => (
    <button type="button" data-policy={p.joinPolicy}>
      join {p.slug}
    </button>
  ),
}));

import { CommunityCard } from "./community-card";

function item(over: Partial<DirectoryItem> = {}): DirectoryItem {
  return {
    id: "c1",
    slug: "acme",
    name: "ACME Builders",
    description: "Builders who ship",
    logoUrl: null,
    joinPolicy: "open",
    memberCount: 12,
    activeRecently: 3,
    isNew: false,
    openRooms: 0,
    wants: [],
    distanceKm: null,
    nextEvent: {
      date: "2026-10-14T00:00:00.000Z",
      city: "Amsterdam",
      online: false,
    },
    faces: [],
    ...over,
  };
}

describe("CommunityCard", () => {
  it("links to the community page, named by the community", () => {
    render(<CommunityCard community={item()} />);
    const link = screen.getByRole("link", { name: "ACME Builders" });
    expect(link).toHaveAttribute("href", "/communities/acme");
    expect(
      screen.getByRole("article", { name: "ACME Builders" }),
    ).toBeInTheDocument();
  });

  it("puts the join control beside the link, not inside it", () => {
    render(<CommunityCard community={item()} />);
    const join = screen.getByRole("button", { name: "join acme" });
    expect(join.closest("a")).toBeNull();
  });

  it("shows the next event with its day and city", () => {
    render(<CommunityCard community={item()} />);
    expect(
      screen.getByText('nextEventAt:{"when":"Wed 14 Oct","place":"Amsterdam"}'),
    ).toBeInTheDocument();
  });

  it("shows only the signals that are there", () => {
    render(
      <CommunityCard
        community={item({ nextEvent: null, activeRecently: 0 })}
      />,
    );
    expect(screen.queryByText(/nextEvent/)).toBeNull();
    expect(screen.queryByText(/activeRecently/)).toBeNull();
    expect(
      screen.getByRole("button", { name: "join acme" }),
    ).toBeInTheDocument();
  });

  it("names an online event's place as online", () => {
    render(
      <CommunityCard
        community={item({
          nextEvent: { ...item().nextEvent!, city: null, online: true },
        })}
      />,
    );
    expect(
      screen.getByText(
        'nextEventAt:{"when":"Wed 14 Oct","place":"placeOnline"}',
      ),
    ).toBeInTheDocument();
  });

  it("shows recent activity, the real join policy and the member count", () => {
    render(
      <CommunityCard
        community={item({ joinPolicy: "approval_required", memberCount: 1 })}
      />,
    );
    expect(screen.getByText('activeRecently:{"count":3}')).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "join acme" })).toHaveAttribute(
      "data-policy",
      "approval_required",
    );
    expect(screen.getByText('membersCount:{"count":1}')).toBeInTheDocument();
  });

  it("mentions open rooms only when there are some", () => {
    const { rerender } = render(<CommunityCard community={item()} />);
    expect(screen.queryByText(/openRooms/)).toBeNull();
    rerender(<CommunityCard community={item({ openRooms: 3 })} />);
    expect(screen.getByText('openRooms:{"count":3}')).toBeInTheDocument();
  });

  it("says how far it is only when sorting by distance", () => {
    const { rerender } = render(
      <CommunityCard community={item({ distanceKm: 12 })} />,
    );
    expect(screen.queryByText(/distanceAway/)).toBeNull();
    rerender(
      <CommunityCard community={item({ distanceKm: 12 })} showDistance />,
    );
    expect(screen.getByText('distanceAway:{"km":12}')).toBeInTheDocument();
  });

  it("marks a new community", () => {
    const { rerender } = render(<CommunityCard community={item()} />);
    expect(screen.queryByText("isNew")).toBeNull();
    rerender(<CommunityCard community={item({ isNew: true })} />);
    expect(screen.getByText("isNew")).toBeInTheDocument();
  });

  it.each([false, true])(
    "withholds restricted counts, activity and rooms (redesign=%s)",
    (redesigned) => {
      const { container } = render(
        <CommunityCard
          redesigned={redesigned}
          community={item({
            joinPolicy: "invite_only",
            memberCount: null,
            activeRecently: null,
            openRooms: null,
            nextEvent: null,
          })}
        />,
      );
      expect(screen.queryByText(/membersCount/)).toBeNull();
      expect(screen.queryByText(/activeRecently/)).toBeNull();
      expect(screen.queryByText(/openRooms/)).toBeNull();
      expect(screen.queryByTestId("stack")).toBeNull();
      expect(container.textContent).not.toMatch(/null|NaN/);
      // The join control keeps its place at the foot of the card.
      expect(
        screen.getByRole("button", { name: "join acme" }),
      ).toBeInTheDocument();
    },
  );

  it("hides the face stack from screen readers (the count is in text)", () => {
    render(<CommunityCard community={item()} />);
    expect(screen.getByTestId("stack").parentElement).toHaveAttribute(
      "aria-hidden",
      "true",
    );
  });

  it("renders meaningful cover variation from directory data without a profile read", () => {
    const { rerender } = render(
      <CommunityCard community={item({ wants: ["learn"] })} redesigned />,
    );
    const art = screen.getByTestId("community-art-acme");
    expect(art).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("link", { name: "ACME Builders" })).toHaveAttribute(
      "data-prefetch",
      "false",
    );
    expect(art.style.backgroundImage).toContain("radial-gradient");

    rerender(
      <CommunityCard community={item({ wants: ["build"] })} redesigned />,
    );
    expect(art.style.backgroundImage).toContain("radial-gradient");
    expect(profile.read).not.toHaveBeenCalled();
  });

  it("gives new communities a stable color pattern that survives the new period", () => {
    const community = item({ isNew: true, wants: ["learn"] });
    const { rerender } = render(
      <CommunityCard community={community} redesigned />,
    );
    const art = screen.getByTestId("community-art-acme");
    const pattern = art.style.backgroundImage;
    expect(pattern).toContain("radial-gradient");
    rerender(
      <CommunityCard
        community={{ ...community, activeRecently: 9 }}
        redesigned
      />,
    );
    expect(art.style.backgroundImage).toBe(pattern);
    rerender(
      <CommunityCard community={{ ...community, id: "other" }} redesigned />,
    );
    expect(art.style.backgroundImage).not.toBe(pattern);
    rerender(
      <CommunityCard community={{ ...community, isNew: false }} redesigned />,
    );
    expect(art.style.backgroundImage).toBe(pattern);
  });

  it("keeps snug title leading in the merged redesign classes", () => {
    render(<CommunityCard community={item()} redesigned />);
    const title = screen.getByRole("heading", { name: "ACME Builders" });
    expect(twMerge(title.className).split(" ")).toEqual(
      expect.arrayContaining(["text-lg", "leading-snug"]),
    );
  });

  it("shows the next event separately from activity and omits intent copy without a description", () => {
    render(
      <CommunityCard
        community={item({
          description: null,
          wants: ["meet", "learn"],
          activeRecently: 3,
        })}
        redesigned
      />,
    );
    const signals = screen
      .getByText(/nextEventAt/)
      .closest("p")!.parentElement!;
    expect(signals.firstElementChild).toHaveTextContent("activeRecently");
    expect(signals.lastElementChild).toHaveTextContent(
      'nextEventAt:{"when":"Wed 14 Oct","place":"Amsterdam"}',
    );
    expect(screen.queryByText(/intentAtPlace|^learn$|^meet$/)).toBeNull();
  });

  it.each(["approval_required", "invite_only"] as const)(
    "names the %s lock from the existing policy only in the redesign",
    (joinPolicy) => {
      const community = item({ joinPolicy });
      const { rerender } = render(<CommunityCard community={community} />);
      expect(screen.queryByTitle(joinPolicy)).toBeNull();
      rerender(<CommunityCard community={community} redesigned />);
      expect(screen.getByTitle(joinPolicy).querySelector("svg")).toBeTruthy();
      expect(
        screen.getByRole("link", { name: community.name }),
      ).toHaveAccessibleDescription(new RegExp(joinPolicy));
      expect(screen.getByRole("button", { name: "join acme" })).toHaveAttribute(
        "data-policy",
        joinPolicy,
      );
    },
  );

  it("keeps the same fallback illustration when community activity changes", () => {
    const { rerender } = render(
      <CommunityCard community={item()} redesigned />,
    );
    const art = screen.getByTestId("community-art-acme");
    const cover = art.style.backgroundImage;
    expect(cover).toContain("radial-gradient");
    rerender(
      <CommunityCard
        community={item({ activeRecently: 8, memberCount: null })}
        redesigned
      />,
    );
    expect(art.style.backgroundImage).toBe(cover);
  });

  it("leaves out filler when the pitch, intent, event and activity are unavailable", () => {
    render(
      <CommunityCard
        community={item({
          description: null,
          joinPolicy: "approval_required",
          activeRecently: null,
          memberCount: null,
          nextEvent: null,
        })}
        redesigned
      />,
    );
    expect(
      screen.queryByText(/Membership|noDescription|membersCount/),
    ).toBeNull();
  });

  it("keeps the profile lookup and pitch fallback out of the legacy card", () => {
    render(
      <CommunityCard
        community={item({
          description: null,
          nextEvent: null,
          activeRecently: 0,
        })}
      />,
    );
    expect(profile.read).not.toHaveBeenCalled();
    expect(
      screen.getByTestId("community-art-acme").style.backgroundImage,
    ).toContain("radial-gradient");
    expect(screen.queryByText(/Membership/)).toBeNull();
  });
});
