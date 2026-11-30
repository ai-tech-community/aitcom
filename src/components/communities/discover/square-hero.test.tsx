import { afterEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { DirectoryItem } from "./community-signals";

const state = vi.hoisted(() => ({
  items: [] as unknown[],
  lastInput: null as unknown,
  isError: false,
  startCreate: vi.fn(),
  talkingIn: [] as string[],
}));

vi.mock("@/trpc/react", () => ({
  api: {
    communities: {
      directory: {
        useQuery: (input: unknown) => {
          state.lastInput = input;
          return {
            isLoading: false,
            isError: state.isError,
            data: state.isError ? undefined : { items: state.items },
          };
        },
      },
    },
  },
}));
vi.mock("next-intl", () => ({
  useLocale: () => "en",
  useTranslations: () => (k: string, vars?: Record<string, unknown>) =>
    vars ? `${k}:${JSON.stringify(vars)}` : k,
}));
vi.mock("./square-rooms", () => ({
  useSquareRooms: () => ({
    data: {
      talking: [],
      talkingCommunities: state.talkingIn,
      quiet: [],
    },
  }),
}));
vi.mock("./join-action", () => ({
  JoinAction: (p: { slug: string; onPress?: () => void }) => (
    <button type="button" onClick={p.onPress}>
      join {p.slug}
    </button>
  ),
}));
vi.mock("@/components/communities/create-community-dialog", () => ({
  CreateCommunityButton: ({ children }: { children: React.ReactNode }) => (
    <button onClick={state.startCreate}>{children}</button>
  ),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({
    href,
    children,
    ...p
  }: {
    href: string;
    children?: React.ReactNode;
  }) => (
    <a href={href} {...p}>
      {children}
    </a>
  ),
}));
import { SquareHero } from "./square-hero";

function item(slug: string, name: string, over: Partial<DirectoryItem> = {}) {
  return {
    id: slug,
    slug,
    name,
    description: null,
    logoUrl: null,
    joinPolicy: "open",
    memberCount: 4,
    activeRecently: 0,
    isNew: false,
    openRooms: 0,
    wants: [],
    distanceKm: null,
    nextEvent: null,
    faces: [],
    ...over,
  } satisfies DirectoryItem;
}

const HEADLINE = <h1>Find your people</h1>;

afterEach(() => {
  state.isError = false;
  state.talkingIn = [];
  state.startCreate.mockReset();
});

describe("SquareHero", () => {
  it("carries the page headline", () => {
    state.items = [];
    render(<SquareHero headline={HEADLINE} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Find your people",
    );
  });

  it("asks for the most active communities", () => {
    state.items = [item("a", "Alpha")];
    render(<SquareHero headline={HEADLINE} />);
    expect(state.lastInput).toEqual({
      sort: "active",
      limit: 10,
      locale: "en",
    });
  });

  it("shows an accessible link, color swatch and actions for each community", () => {
    state.items = [
      item("a", "Alpha", { isNew: true }),
      item("b", "Beta", { activeRecently: 3 }),
    ];
    state.talkingIn = ["b"];
    const { container } = render(<SquareHero headline={HEADLINE} compact />);
    const beta = screen.getByRole("link", { name: "Beta" });
    expect(beta).toHaveAttribute("href", "/communities/b");
    expect(
      (beta.firstElementChild as HTMLElement).style.backgroundImage,
    ).toContain("radial-gradient");
    expect(screen.getByRole("button", { name: "join b" })).toBeInTheDocument();
    expect(screen.getByText("talkedToday")).toBeInTheDocument();
    expect(screen.getByText("isNew")).toBeInTheDocument();
    expect(screen.getByText('activeRecently:{"count":3}')).toBeInTheDocument();
    expect(container.querySelector("pre")).toBeNull();
  });

  it("keeps withheld member and activity counts private", () => {
    state.items = [
      item("c", "Closed", { memberCount: null, activeRecently: null }),
    ];
    render(<SquareHero headline={HEADLINE} />);
    expect(screen.getByRole("link", { name: "Closed" })).toBeInTheDocument();
    expect(screen.queryByText(/membersCount|activeRecently/)).toBeNull();
  });

  it("supports creating a community with no square results or after a failed request", () => {
    state.items = [];
    const { rerender } = render(<SquareHero headline={HEADLINE} compact />);
    expect(
      screen.getByRole("button", { name: "inviteAction" }),
    ).toBeInTheDocument();
    state.isError = true;
    rerender(<SquareHero headline={HEADLINE} compact />);
    fireEvent.click(screen.getByRole("button", { name: "inviteAction" }));
    expect(state.startCreate).toHaveBeenCalledOnce();
  });
});
