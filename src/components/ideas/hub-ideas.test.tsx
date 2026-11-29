import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HubIdeas } from "./hub-ideas";

const { mockGetIdeas, mockUseUtils, mockUseMutation, shell } = vi.hoisted(
  () => ({
    mockGetIdeas: vi.fn(),
    mockUseUtils: vi.fn(),
    mockUseMutation: vi.fn(),
    shell: { current: null as "hub" | null },
  }),
);

vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: mockUseUtils,
    forum: {
      getIdeas: { useQuery: mockGetIdeas },
      submitIdea: { useMutation: mockUseMutation },
      toggleVote: { useMutation: mockUseMutation },
    },
  },
}));

vi.mock("@/components/auth/auth-required-dialog", () => ({
  useRequireAuth: () => ({
    requireAuth: (fn: () => void) => fn(),
    promptAuth: vi.fn(),
  }),
}));

vi.mock("@/components/shells/site-shell-context", () => ({
  useSiteShell: () => shell.current,
}));

vi.mock("next-intl", () => ({
  useTranslations: () => (key: string) => key,
}));

beforeEach(() => {
  shell.current = null;
});

describe("HubIdeas", () => {
  it("renders ideas with category and status badges", () => {
    mockUseUtils.mockReturnValue({
      forum: { getIdeas: { invalidate: vi.fn() } },
    });
    mockUseMutation.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockGetIdeas.mockReturnValue({
      isLoading: false,
      data: [
        {
          id: 1,
          title: "Agents need a calendar tool",
          description: "Let agents check event schedules.",
          status: "open",
          category: "agent-capability",
          voteCount: 3,
          hasVoted: false,
          authorName: "zvi",
        },
      ],
    });

    render(<HubIdeas />);
    expect(screen.getByText("Agents need a calendar tool")).toBeInTheDocument();
    // "categoryAgentCapability" appears both as a filter chip (button) and
    // as the idea's category badge (span) — assert the badge specifically.
    const categoryEls = screen.getAllByText("categoryAgentCapability");
    expect(categoryEls.some((el) => el.tagName === "SPAN")).toBe(true);
    expect(screen.getByText("statusOpen")).toBeInTheDocument();
  });

  it("opens the form initially when initialShowForm is set", () => {
    mockUseUtils.mockReturnValue({
      forum: { getIdeas: { invalidate: vi.fn() } },
    });
    mockUseMutation.mockReturnValue({ mutate: vi.fn(), isPending: false });
    mockGetIdeas.mockReturnValue({ isLoading: false, data: [] });

    render(<HubIdeas initialCategory="agent-capability" initialShowForm />);
    expect(
      screen.getByPlaceholderText("formTitlePlaceholder"),
    ).toBeInTheDocument();
  });

  it("keeps the idea submission on the same mutation in the Hub shell", () => {
    shell.current = "hub";
    const mutate = vi.fn();
    mockUseUtils.mockReturnValue({
      forum: { getIdeas: { invalidate: vi.fn() } },
    });
    mockUseMutation.mockReturnValue({ mutate, isPending: false });
    mockGetIdeas.mockReturnValue({ isLoading: false, data: [] });

    render(<HubIdeas />);
    fireEvent.click(screen.getByRole("button", { name: "suggest" }));
    fireEvent.change(screen.getByRole("textbox", { name: "title" }), {
      target: { value: "Add a calendar view" },
    });
    fireEvent.click(screen.getByRole("button", { name: "submit" }));
    expect(mutate).toHaveBeenCalledWith({
      title: "Add a calendar view",
      description: undefined,
      category: "platform",
    });
  });

  it.each([null, "hub"] as const)(
    "sends the same vote in the %s shell",
    (mode) => {
      shell.current = mode;
      const mutate = vi.fn();
      mockUseUtils.mockReturnValue({
        forum: {
          getIdeas: {
            invalidate: vi.fn(),
            cancel: vi.fn(),
            getData: vi.fn(),
            setData: vi.fn(),
          },
        },
      });
      mockUseMutation.mockReturnValue({ mutate, isPending: false });
      mockGetIdeas.mockReturnValue({
        isLoading: false,
        data: [
          {
            id: 7,
            title: "Calendar tool",
            description: null,
            status: "open",
            category: "platform",
            voteCount: 0,
            hasVoted: false,
            authorName: "zvi",
          },
        ],
      });

      render(<HubIdeas />);
      fireEvent.click(
        screen.getByRole("button", { name: mode ? "vote" : /0/ }),
      );
      expect(mutate).toHaveBeenCalledWith({ ideaId: 7 });
    },
  );
});
