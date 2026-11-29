// A refused vote on a Launchpad project says what to do next: accept the
// project's own community rules (not the Hub's), or join the community. A
// signed-in member is never told to sign in.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import en from "../../../messages/en.json";

import { SiteShellContext } from "@/components/shells/site-shell-context";

interface VoteOptions {
  onMutate?: (input: { projectId: number }) => Promise<unknown>;
  onError?: (
    error: { message: string; data?: { code?: string } },
    input: { projectId: number },
    ctx: unknown,
  ) => void;
}

const m = vi.hoisted(() => ({
  vote: {} as VoteOptions,
  mutate: vi.fn(),
  openRulesModal: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/components/auth/auth-required-dialog", () => ({
  useRequireAuth: () => ({ requireAuth: (run: () => void) => run() }),
}));
vi.mock("@/components/community/rules-provider", () => ({
  useRulesModal: () => ({ openRulesModal: m.openRulesModal }),
}));
vi.mock("sonner", () => ({
  toast: { error: m.toastError, success: vi.fn() },
}));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({
      launchpad: {
        list: {
          cancel: vi.fn(),
          getData: vi.fn(),
          setData: vi.fn(),
          invalidate: vi.fn(),
        },
      },
    }),
    launchpad: {
      vote: {
        useMutation: (options: VoteOptions) => {
          m.vote = options;
          return { mutate: m.mutate, isPending: false };
        },
      },
    },
  },
}));

import { LaunchpadCard } from "./launchpad-card";

function renderCard(communitySlug: string | null, redesign = false) {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <LaunchpadCard
        index={0}
        redesign={redesign}
        project={{
          id: 7,
          title: "Robot arm",
          slug: "robot-arm",
          stage: "idea",
          hasVoted: false,
          voteCount: 3,
          createdAt: "2026-11-01T00:00:00.000Z",
          communitySlug,
        }}
      />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: /3/ }));
}

beforeEach(() => {
  vi.clearAllMocks();
  m.vote = {};
});

describe("LaunchpadCard vote errors", () => {
  it.each([false, true])(
    "opens the project community’s rules with redesign %s",
    (redesign) => {
      renderCard("makers", redesign);
      expect(m.mutate).toHaveBeenCalledWith({ projectId: 7 });
      m.vote.onError?.(
        {
          message: "RULES_NOT_ACCEPTED",
          data: { code: "PRECONDITION_FAILED" },
        },
        { projectId: 7 },
        undefined,
      );
      expect(m.openRulesModal).toHaveBeenCalledWith("makers");
      expect(m.toastError).not.toHaveBeenCalledWith("Sign in to vote");
    },
  );

  it("tells a signed-in non-member to join, not to sign in", () => {
    renderCard("makers");
    m.vote.onError?.(
      {
        message: "Must be an active community member",
        data: { code: "FORBIDDEN" },
      },
      { projectId: 7 },
      undefined,
    );
    expect(m.toastError).toHaveBeenCalledWith(en.launchpad.vote.membersOnly);
    expect(m.openRulesModal).not.toHaveBeenCalled();
  });

  it("provides the comment count as screen reader text", () => {
    renderCard("makers", true);
    const label = screen.getByText("0 comments");
    expect(label).toHaveClass("sr-only");
    expect(label.parentElement).not.toHaveAttribute("aria-label");
  });
});

it("shows the builder byline and keeps the original link and vote with an unpopulated cover", () => {
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <SiteShellContext.Provider value={{ shell: "hub", community: false }}>
        <LaunchpadCard
          index={0}
          project={{
            id: 9,
            title: "Open Hardware",
            slug: "open-hardware",
            stage: "prototype",
            coverImage: 112,
            authorName: "Dana",
            hasVoted: false,
            voteCount: 0,
            createdAt: "2026-11-01T00:00:00.000Z",
          }}
        />
      </SiteShellContext.Provider>
    </NextIntlClientProvider>,
  );
  expect(screen.getByText("Dana")).toBeInTheDocument();
  expect(screen.queryByAltText("")).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Open Hardware/ })).toHaveAttribute(
    "href",
    "/launchpad/open-hardware",
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Upvote Open Hardware (0)" }),
  );
  expect(m.mutate).toHaveBeenCalledWith({ projectId: 9 });
});

it("shows a project cover when the existing relationship already has a URL", () => {
  render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <SiteShellContext.Provider value={{ shell: "hub", community: false }}>
        <LaunchpadCard
          index={0}
          project={{
            id: 9,
            title: "Open Hardware",
            slug: "open-hardware",
            stage: "prototype",
            coverImage: { url: "/covers/hardware.jpg" },
            hasVoted: false,
            createdAt: "2026-11-01T00:00:00.000Z",
          }}
        />
      </SiteShellContext.Provider>
    </NextIntlClientProvider>,
  );
  expect(screen.getByAltText("")).toHaveAttribute(
    "src",
    expect.stringContaining("/_next/image?url=%2Fcovers%2Fhardware.jpg"),
  );
});
